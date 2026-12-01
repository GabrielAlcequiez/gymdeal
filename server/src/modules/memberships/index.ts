import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import { createMembershipsService } from './service.ts';

export type { Light, MembershipState } from './service.ts';
export { statusOf } from './service.ts';
export const migrations = migrationsOf('memberships', import.meta.url);

/** Dueño de la vigencia de los socios y del semáforo (`statusOf`). */
export function createMembershipsModule(ctx: AppContext) {
  const svc = createMembershipsService(ctx);
  return {
    api: {
      statesFor: svc.statesFor,
      stateOf: svc.stateOf,
      statusOf: svc.statusOf,
      extend: svc.extend,
      revertPayment: svc.revertPayment,
      adjust: svc.adjust,
      events: svc.events,
    },
  };
}

export type MembershipsModule = ReturnType<typeof createMembershipsModule>;
