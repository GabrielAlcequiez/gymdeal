import { AppError } from '../../shared/errors/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { dayEndUtc, dayStartUtc } from '../../shared/time/clock.ts';
import * as repo from './repo.ts';

export interface ShiftView {
  id: number;
  userId: number;
  userName: string;
  openedAt: string;
  closedAt: string | null;
}

export const shiftView = (s: repo.ShiftRow): ShiftView => ({
  id: s.id,
  userId: s.user_id,
  userName: s.user_name,
  openedAt: s.opened_at,
  closedAt: s.closed_at,
});

export function createShiftsService(ctx: AppContext) {
  const { db, clock } = ctx;

  function current(gymId: number, userId: number): ShiftView | null {
    const s = repo.findOpenShift(db, gymId, userId);
    return s ? shiftView(s) : null;
  }

  function open(session: { gymId: number; userId: number; name: string }): ShiftView {
    if (repo.findOpenShift(db, session.gymId, session.userId)) {
      throw new AppError(409, 'SHIFT_ALREADY_OPEN', 'Ya tienes un turno abierto.');
    }
    const id = repo.insertShift(db, session.gymId, session.userId, session.name, clock.now().toISOString());
    return shiftView(repo.findShift(db, session.gymId, id)!);
  }

  /** Para cobrar hace falta un turno abierto: devuelve su id o lanza 409 SHIFT_REQUIRED. */
  function requireOpenShiftId(gymId: number, userId: number): number {
    const s = repo.findOpenShift(db, gymId, userId);
    if (!s) {
      throw new AppError(409, 'SHIFT_REQUIRED', 'Debes iniciar tu turno antes de registrar cobros.');
    }
    return s.id;
  }

  /** Turnos abiertos entre dos fechas locales (inclusivas), más recientes primero. */
  function listBetween(gymId: number, fromDate: string, toDate: string): ShiftView[] {
    return repo.listShiftsOpenedBetween(db, gymId, dayStartUtc(fromDate), dayEndUtc(toDate)).map(shiftView);
  }

  return { current, open, requireOpenShiftId, listBetween };
}

export type ShiftsService = ReturnType<typeof createShiftsService>;
