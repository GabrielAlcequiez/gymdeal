import { validationError } from '../../shared/errors/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { dayEndUtc, dayStartUtc } from '../../shared/time/clock.ts';
import type { PaymentView } from '../payments/index.ts';

export interface IncomeQuery {
  from?: string;
  to?: string;
  userId?: number;
  method?: 'EFECTIVO' | 'TRANSFERENCIA';
  shiftId?: number;
}

export interface IncomeReport {
  filters: { from: string | null; to: string | null; userId: number | null; method: string | null; shiftId: number | null };
  payments: PaymentView[];
  totals: { cashCents: number; transferCents: number; totalCents: number; count: number };
}

/** Lo que reports necesita de payments (inyectado en la composición). */
export interface ReportsDeps {
  income(
    gymId: number,
    f: { fromUtc: string | null; toUtc: string | null; userId?: number; method?: 'EFECTIVO' | 'TRANSFERENCIA'; shiftId?: number },
  ): PaymentView[];
}

export function createReportsService(ctx: AppContext, deps: ReportsDeps) {
  /**
   * Ingresos del gimnasio. Solo pagos válidos (los anulados no suman).
   * Rango por defecto: hoy; si se filtra por turno y no hay fechas, no se limita por fecha.
   */
  function income(gymId: number, q: IncomeQuery): IncomeReport {
    let from = q.from ?? null;
    let to = q.to ?? null;
    if (!from && !to && !q.shiftId) from = to = ctx.clock.today();
    else if (from && !to) to = from;
    else if (to && !from) from = to;
    if (from && to && from > to) {
      throw validationError({ to: 'La fecha final no puede ser anterior a la fecha inicial' });
    }

    const payments = deps.income(gymId, {
      fromUtc: from ? dayStartUtc(from) : null,
      toUtc: to ? dayEndUtc(to) : null,
      userId: q.userId,
      method: q.method,
      shiftId: q.shiftId,
    });
    let cash = 0;
    let transfer = 0;
    for (const p of payments) {
      if (p.method === 'EFECTIVO') cash += p.amountCents;
      else transfer += p.amountCents;
    }
    return {
      filters: { from, to, userId: q.userId ?? null, method: q.method ?? null, shiftId: q.shiftId ?? null },
      payments,
      totals: { cashCents: cash, transferCents: transfer, totalCents: cash + transfer, count: payments.length },
    };
  }

  return { income };
}

export type ReportsService = ReturnType<typeof createReportsService>;
