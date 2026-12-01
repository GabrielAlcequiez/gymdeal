import { Router } from 'express';
import { z } from 'zod';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { parse } from '../../shared/http/validate.ts';
import type { CheckinService } from './service.ts';

const historyQuery = z.object({
  memberId: z.coerce.number().int().positive(),
  limit: z.coerce.number().int().min(1).max(200).default(30),
});

export function createCheckinRouter(svc: CheckinService, auth: Auth): Router {
  const router = Router();

  // Valida la entrada por documento o código. Dueño y recepción.
  router.post('/checkin', auth.requireAuth, (req, res) => {
    res.json(svc.validate(getSession(res), (req.body as { value?: unknown } | undefined)?.value));
  });

  router.get('/checkins', auth.requireAuth, (req, res) => {
    const { memberId, limit } = parse(historyQuery, req.query);
    res.json({ checkins: svc.history(getSession(res).gymId, memberId, limit) });
  });

  return router;
}
