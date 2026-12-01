import { Router } from 'express';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import type { ShiftsService } from './service.ts';

export function createShiftsRouter(svc: ShiftsService, auth: Auth): Router {
  const router = Router();

  router.get('/shifts/current', auth.requireAuth, (_req, res) => {
    const s = getSession(res);
    res.json({ shift: svc.current(s.gymId, s.userId) });
  });

  router.post('/shifts/open', auth.requireAuth, (_req, res) => {
    res.status(201).json(svc.open(getSession(res)));
  });

  return router;
}
