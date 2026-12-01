import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { PaymentsModule } from '../payments/index.ts';
import type { ShiftsModule } from '../shifts/index.ts';
import { createCashupRouter } from './routes.ts';
import { createCashupService } from './service.ts';

/**
 * Cierre de turno (HU-08): orquesta `shifts` (el turno) y `payments` (el efectivo cobrado)
 * sin que ellos se dependan entre sí.
 */
export function createCashupModule(ctx: AppContext, auth: Auth, d: { shifts: ShiftsModule; payments: PaymentsModule }) {
  const svc = createCashupService(ctx, {
    getShift: d.shifts.api.get,
    closeShift: d.shifts.api.close,
    listClosed: d.shifts.api.listClosed,
    cashForShift: d.payments.api.cashForShift,
  });
  return { router: createCashupRouter(svc, auth) };
}

export type CashupModule = ReturnType<typeof createCashupModule>;
