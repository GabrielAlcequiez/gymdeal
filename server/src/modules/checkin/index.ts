import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import type { MembersModule } from '../members/index.ts';
import { createCheckinRouter } from './routes.ts';
import { createCheckinService } from './service.ts';

export const migrations = migrationsOf('checkin', import.meta.url);

/** Validación de acceso con semáforo y registro de asistencia. */
export function createCheckinModule(ctx: AppContext, auth: Auth, members: MembersModule) {
  const svc = createCheckinService(ctx, {
    findForCheckin: members.api.findForCheckin,
    getMember: members.api.getMember,
  });
  return { router: createCheckinRouter(svc, auth), api: { countAllowed: svc.countAllowed } };
}

export type CheckinModule = ReturnType<typeof createCheckinModule>;
