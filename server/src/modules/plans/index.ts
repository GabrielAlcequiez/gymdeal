import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import { createPlansRouter } from './routes.ts';
import { createPlansService } from './service.ts';

export type { Plan } from './service.ts';
export const migrations = migrationsOf('plans', import.meta.url);

/**
 * API pública del módulo plans. Otros módulos (payments) usan `api` para leer
 * planes siempre acotados al gimnasio de la sesión.
 */
export function createPlansModule(ctx: AppContext, auth: Auth) {
  const svc = createPlansService(ctx);
  return {
    router: createPlansRouter(svc, auth),
    api: { getPlan: svc.get, getActivePlan: svc.getActive },
  };
}

export type PlansModule = ReturnType<typeof createPlansModule>;
