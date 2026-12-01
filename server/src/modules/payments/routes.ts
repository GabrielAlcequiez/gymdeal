import { Router } from 'express';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { idParam } from '../../shared/http/params.ts';
import { parse } from '../../shared/http/validate.ts';
import type { PaymentsService } from './service.ts';
import { adjustSchema, listQuerySchema, paymentSchema, voidSchema } from './schemas.ts';

export function createPaymentsRouter(svc: PaymentsService, auth: Auth): Router {
  const router = Router();

  // Dueño y recepción pueden cobrar. La clave de idempotencia evita cobros duplicados.
  router.post('/payments', auth.requireAuth, (req, res) => {
    const key = req.header('idempotency-key')?.trim().slice(0, 100) || null;
    const out = svc.create(getSession(res), parse(paymentSchema, req.body), key);
    res.status(out.replay ? 200 : 201).json(out);
  });

  // Historial (consulta): ambos roles; anular/ajustar es exclusivo del dueño (HU-06).
  router.get('/payments', auth.requireAuth, (req, res) => {
    const { memberId, limit } = parse(listQuerySchema, req.query);
    res.json({ payments: svc.list(getSession(res).gymId, memberId, limit) });
  });

  // Corrección contable: exclusiva del dueño (HU-06). La recepción recibe 403.
  const owner = [auth.requireAuth, auth.requireRole('OWNER')];

  router.post('/payments/:id/void', ...owner, (req, res) => {
    const { reason } = parse(voidSchema, req.body);
    res.json(svc.voidPayment(getSession(res), idParam(req.params.id), reason));
  });

  router.post('/memberships/:memberId/adjustment', ...owner, (req, res) => {
    res.json(svc.adjustExpiry(getSession(res), idParam(req.params.memberId), parse(adjustSchema, req.body)));
  });

  router.get('/memberships/:memberId/events', ...owner, (req, res) => {
    res.json({ events: svc.membershipEvents(getSession(res).gymId, idParam(req.params.memberId)) });
  });

  return router;
}
