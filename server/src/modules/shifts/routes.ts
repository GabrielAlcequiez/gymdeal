import { Router } from 'express';
import { z } from 'zod';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { parse } from '../../shared/http/validate.ts';
import type { AppContext } from '../../shared/context.ts';
import { isValidDate } from '../../shared/time/clock.ts';
import type { ShiftsService } from './service.ts';

const date = z.string().refine(isValidDate, { message: 'Fecha inválida (AAAA-MM-DD)' });
const rangeQuery = z.object({ from: date.optional(), to: date.optional() });

export function createShiftsRouter(ctx: AppContext, svc: ShiftsService, auth: Auth): Router {
  const router = Router();

  router.get('/shifts/current', auth.requireAuth, (_req, res) => {
    const s = getSession(res);
    res.json({ shift: svc.current(s.gymId, s.userId) });
  });

  router.post('/shifts/open', auth.requireAuth, (_req, res) => {
    res.status(201).json(svc.open(getSession(res)));
  });

  // Lista de turnos para los filtros del reporte (solo dueño). Por defecto, los de hoy.
  router.get('/shifts', auth.requireAuth, auth.requireRole('OWNER'), (req, res) => {
    const { from, to } = parse(rangeQuery, req.query);
    const today = ctx.clock.today();
    res.json({ shifts: svc.listBetween(getSession(res).gymId, from ?? today, to ?? from ?? today) });
  });

  return router;
}
