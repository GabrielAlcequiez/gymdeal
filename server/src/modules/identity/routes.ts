import { Router } from 'express';
import { getSession, signToken } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { notFound } from '../../shared/errors/index.ts';
import { parse } from '../../shared/http/validate.ts';
import type { AppContext } from '../../shared/context.ts';
import type { IdentityService } from './service.ts';
import {
  changePasswordSchema,
  createReceptionistSchema,
  loginSchema,
  registerSchema,
  resendSchema,
  verifySchema,
} from './schemas.ts';

export function createIdentityRouter(ctx: AppContext, svc: IdentityService, auth: Auth): Router {
  const router = Router();

  router.post('/auth/register', (req, res) => {
    const out = svc.register(parse(registerSchema, req.body));
    res.status(201).json({
      email: out.email,
      message: 'Cuenta creada. Te enviamos un enlace para confirmar tu correo.',
    });
  });

  router.post('/auth/verify', (req, res) => {
    const { token } = parse(verifySchema, req.body);
    res.json(svc.verify(token));
  });

  router.post('/auth/resend-verification', (req, res) => {
    const { email } = parse(resendSchema, req.body);
    svc.resendVerification(email);
    res.json({ message: 'Si el correo tiene una cuenta pendiente, enviamos un nuevo enlace válido por 24 horas.' });
  });

  router.post('/auth/login', (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const session = svc.login(email, password);
    res.json({ token: signToken(ctx.config, session), me: svc.getMe(session.userId) });
  });

  router.get('/auth/me', auth.requireAuthAllowPasswordChange, (_req, res) => {
    res.json(svc.getMe(getSession(res).userId));
  });

  router.post('/auth/change-password', auth.requireAuthAllowPasswordChange, (req, res) => {
    const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
    svc.changePassword(getSession(res).userId, currentPassword, newPassword);
    res.json({ message: 'Contraseña actualizada.' });
  });

  // Gestión de cuentas del gimnasio: solo el dueño.
  const owner = [auth.requireAuth, auth.requireRole('OWNER')];

  router.get('/users', ...owner, (_req, res) => {
    res.json({ users: svc.listStaff(getSession(res).gymId) });
  });

  router.post('/users', ...owner, (req, res) => {
    const input = parse(createReceptionistSchema, req.body);
    res.status(201).json(svc.createReceptionist(getSession(res).gymId, input));
  });

  router.post('/users/:id/deactivate', ...owner, (req, res) => {
    res.json(svc.setStaffActive(getSession(res), Number(req.params.id), false));
  });

  router.post('/users/:id/activate', ...owner, (req, res) => {
    res.json(svc.setStaffActive(getSession(res), Number(req.params.id), true));
  });

  // Perfil del gimnasio propio. Cualquier otro id responde 404 (aislamiento).
  router.get('/gyms/:gymId', auth.requireAuth, (req, res) => {
    const session = getSession(res);
    if (Number(req.params.gymId) !== session.gymId) throw notFound('Gimnasio no encontrado');
    res.json(svc.getGym(session.gymId));
  });

  return router;
}
