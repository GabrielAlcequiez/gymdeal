import { createAuth } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import { createIdentityRouter } from './routes.ts';
import { createIdentityService } from './service.ts';

export const migrations = migrationsOf('identity', import.meta.url);

/**
 * API pública del módulo identity: registro/verificación/login, el middleware
 * de autenticación que usan los demás módulos y consultas mínimas.
 */
export function createIdentityModule(ctx: AppContext) {
  const svc = createIdentityService(ctx);
  const auth: Auth = createAuth(ctx.config, svc.loadSession);
  return {
    router: createIdentityRouter(ctx, svc, auth),
    auth,
    api: { getGym: svc.getGym },
  };
}

export type IdentityModule = ReturnType<typeof createIdentityModule>;
