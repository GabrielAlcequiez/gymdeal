import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import type { MembershipsModule } from '../memberships/index.ts';
import { createMembersRouter } from './routes.ts';
import { createMembersService } from './service.ts';

export type { MemberView } from './service.ts';
export const migrations = migrationsOf('members', import.meta.url);

/** Alta, consulta y búsqueda de socios. Otros módulos usan `api` (siempre acotado al gimnasio). */
export function createMembersModule(ctx: AppContext, auth: Auth, memberships: MembershipsModule) {
  const svc = createMembersService(ctx, memberships.api);
  return {
    router: createMembersRouter(svc, auth),
    api: { getMember: svc.get, findForCheckin: svc.findForCheckin, searchMembers: svc.search },
  };
}

export type MembersModule = ReturnType<typeof createMembersModule>;
