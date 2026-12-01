import type { ClientModule } from '../../shared/module.ts';

export { ShiftBar, useCurrentShift } from './useCurrentShift.tsx';
export type { Shift } from './useCurrentShift.tsx';

/** La pantalla de cierre de turno se agrega con HU-08. */
export const shiftsModule: ClientModule = { routes: [] };
