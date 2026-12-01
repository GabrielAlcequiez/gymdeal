import { Router } from 'express';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { idParam } from '../../shared/http/params.ts';
import { parse } from '../../shared/http/validate.ts';
import { addDays } from '../../shared/time/clock.ts';
import type { CashupService } from './service.ts';
import { closeSchema, closingsQuery } from './schemas.ts';

export function createCashupRouter(svc: CashupService, auth: Auth): Router {
  const router = Router();

  // Cada usuario cierra su turno; el dueño puede cerrar cualquiera del gimnasio.
  router.post('/shifts/:id/close', auth.requireAuth, (req, res) => {
    const input = parse(closeSchema, req.body);
    res.json(svc.closeShift(getSession(res), idParam(req.params.id), input));
  });

  // Historial de cierres: el dueño ve todo; recepción solo fecha, hora y monto declarado de los suyos.
  router.get('/closings', auth.requireAuth, (req, res) => {
    const { from, to } = parse(closingsQuery, req.query);
    const today = svc.today();
    res.json(svc.listClosings(getSession(res), from ?? addDays(today, -30), to ?? from ?? today));
  });

  return router;
}
