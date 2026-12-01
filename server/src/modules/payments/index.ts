import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import type { IdentityModule } from '../identity/index.ts';
import type { MembersModule } from '../members/index.ts';
import type { MembershipsModule } from '../memberships/index.ts';
import type { PlansModule } from '../plans/index.ts';
import type { ShiftsModule } from '../shifts/index.ts';
import { createPaymentsRouter } from './routes.ts';
import { createPaymentsService } from './service.ts';

export type { PaymentView } from './service.ts';
export const migrations = migrationsOf('payments', import.meta.url);

export interface PaymentsDeps {
  identity: IdentityModule;
  plans: PlansModule;
  members: MembersModule;
  memberships: MembershipsModule;
  shifts: ShiftsModule;
}

/** Cobros: registra el pago, extiende la vigencia y envía el comprobante. */
export function createPaymentsModule(ctx: AppContext, auth: Auth, d: PaymentsDeps) {
  const svc = createPaymentsService(ctx, {
    getMember: d.members.api.getMember,
    getPlan: d.plans.api.getPlan,
    requireOpenShiftId: d.shifts.api.requireOpenShiftId,
    stateOf: d.memberships.api.stateOf,
    extend: d.memberships.api.extend,
    getGymName: (gymId) => d.identity.api.getGym(gymId).name,
    revertPayment: d.memberships.api.revertPayment,
    adjust: d.memberships.api.adjust,
    events: d.memberships.api.events,
  });
  return { router: createPaymentsRouter(svc, auth), api: { listPayments: svc.list, income: svc.income, cashForShift: svc.cashForShift } };
}

export type PaymentsModule = ReturnType<typeof createPaymentsModule>;
