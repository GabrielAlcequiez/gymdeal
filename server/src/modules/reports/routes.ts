import { Router } from 'express';
import { z } from 'zod';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { parse } from '../../shared/http/validate.ts';
import { isValidDate } from '../../shared/time/clock.ts';
import type { ReportsService } from './service.ts';

const date = z.string().refine(isValidDate, { message: 'Fecha inválida (AAAA-MM-DD)' });

const incomeQuery = z.object({
  from: date.optional(),
  to: date.optional(),
  userId: z.coerce.number().int().positive().optional(),
  method: z.enum(['EFECTIVO', 'TRANSFERENCIA']).optional(),
  shiftId: z.coerce.number().int().positive().optional(),
});

/** Los reportes de caja son exclusivos del dueño. */
export function createReportsRouter(svc: ReportsService, auth: Auth): Router {
  const router = Router();

  router.get('/reports/income', auth.requireAuth, auth.requireRole('OWNER'), (req, res) => {
    res.json(svc.income(getSession(res).gymId, parse(incomeQuery, req.query)));
  });

  return router;
}
