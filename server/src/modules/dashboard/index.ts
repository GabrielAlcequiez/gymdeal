import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { CheckinModule } from '../checkin/index.ts';
import type { MembersModule } from '../members/index.ts';
import type { PaymentsModule } from '../payments/index.ts';
import { createDashboardRouter } from './routes.ts';
import { createDashboardService } from './service.ts';

/** Panel de KPIs y cartera de socios (sin tablas propias: agrega datos de otros módulos). */
export function createDashboardModule(
  ctx: AppContext,
  auth: Auth,
  d: { members: MembersModule; payments: PaymentsModule; checkin: CheckinModule },
) {
  const svc = createDashboardService(ctx, {
    searchMembers: d.members.api.searchMembers,
    income: d.payments.api.income,
    countAllowedCheckins: d.checkin.api.countAllowed,
  });
  return { router: createDashboardRouter(svc, auth) };
}

export type DashboardModule = ReturnType<typeof createDashboardModule>;
