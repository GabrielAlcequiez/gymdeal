import type { Auth } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { migrationsOf } from '../../shared/db/migrate.ts';
import { createShiftsRouter } from './routes.ts';
import { createShiftsService } from './service.ts';

export type { ShiftDetail, ShiftView } from './service.ts';
export const migrations = migrationsOf('shifts', import.meta.url);

/** Turnos de caja: iniciar turno (HU-05) y cierre con declaración de efectivo (HU-08). */
export function createShiftsModule(ctx: AppContext, auth: Auth) {
  const svc = createShiftsService(ctx);
  return {
    router: createShiftsRouter(ctx, svc, auth),
    api: {
      requireOpenShiftId: svc.requireOpenShiftId,
      current: svc.current,
      listBetween: svc.listBetween,
      get: svc.get,
      close: svc.close,
      listClosed: svc.listClosed,
    },
  };
}

export type ShiftsModule = ReturnType<typeof createShiftsModule>;
