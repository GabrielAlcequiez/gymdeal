import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { PaymentsModule } from '../payments/index.ts';
import { createReportsRouter } from './routes.ts';
import { createReportsService } from './service.ts';

/** Reportes de caja e ingresos (sin tablas propias: consulta a payments). */
export function createReportsModule(ctx: AppContext, auth: Auth, payments: PaymentsModule) {
  const svc = createReportsService(ctx, { income: payments.api.income });
  return { router: createReportsRouter(svc, auth) };
}

export type ReportsModule = ReturnType<typeof createReportsModule>;
