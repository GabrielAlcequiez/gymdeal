import { Router } from 'express';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { idParam } from '../../shared/http/params.ts';
import { parse } from '../../shared/http/validate.ts';
import type { PlansService } from './service.ts';
import { planSchema } from './schemas.ts';

export function createPlansRouter(svc: PlansService, auth: Auth): Router {
  const router = Router();
  const owner = [auth.requireAuth, auth.requireRole('OWNER')];

  // Dueño: todos los planes. Recepción: solo los activos, en modo lectura (para cobrar).
  router.get('/plans', auth.requireAuth, (_req, res) => {
    const s = getSession(res);
    res.json({ plans: svc.list(s.gymId, s.role !== 'OWNER') });
  });

  router.post('/plans', ...owner, (req, res) => {
    res.status(201).json(svc.create(getSession(res).gymId, parse(planSchema, req.body)));
  });

  router.put('/plans/:id', ...owner, (req, res) => {
    res.json(svc.update(getSession(res).gymId, idParam(req.params.id), parse(planSchema, req.body)));
  });

  router.post('/plans/:id/deactivate', ...owner, (req, res) => {
    res.json(svc.setActive(getSession(res).gymId, idParam(req.params.id), false));
  });

  router.post('/plans/:id/activate', ...owner, (req, res) => {
    res.json(svc.setActive(getSession(res).gymId, idParam(req.params.id), true));
  });

  return router;
}
