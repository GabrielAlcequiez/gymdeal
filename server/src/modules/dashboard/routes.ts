import { Router } from 'express';
import { z } from 'zod';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { parse } from '../../shared/http/validate.ts';
import type { DashboardService } from './service.ts';

const portfolioQuery = z.object({
  q: z.string().optional(),
  status: z.enum(['VERDE', 'AMARILLO', 'ROJO']).optional(),
});

/** El panel ejecutivo es exclusivo del dueño. */
export function createDashboardRouter(svc: DashboardService, auth: Auth): Router {
  const router = Router();
  const owner = [auth.requireAuth, auth.requireRole('OWNER')];

  router.get('/dashboard', ...owner, (_req, res) => {
    res.json({ cards: svc.cards(getSession(res).gymId) });
  });

  router.get('/dashboard/portfolio', ...owner, (req, res) => {
    const { q, status } = parse(portfolioQuery, req.query);
    res.json({ members: svc.portfolio(getSession(res).gymId, q, status) });
  });

  return router;
}
