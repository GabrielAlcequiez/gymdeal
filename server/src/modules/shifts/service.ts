import { AppError, notFound } from '../../shared/errors/index.ts';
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

/** Vista interna con los datos de cierre (el filtrado por rol lo hace quien la expone). */
export interface ShiftDetail extends ShiftView {
  declaredCents: number | null;
  expectedCents: number | null;
  differenceCents: number | null;
  note: string | null;
}

const detail = (s: repo.ShiftRow): ShiftDetail => ({
  ...shiftView(s),
  declaredCents: s.declared_cash_cents,
  expectedCents: s.expected_cash_cents,
  differenceCents: s.difference_cents,
  note: s.note,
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

  /** Datos completos de un turno del gimnasio (abierto o cerrado). */
  function get(gymId: number, id: number): ShiftDetail {
    const s = repo.findShift(db, gymId, id);
    if (!s) throw notFound('Turno no encontrado', 'SHIFT_NOT_FOUND');
    return detail(s);
  }

  /** Registra el cierre. Falla con 409 si el turno ya estaba cerrado (también ante dos cierres simultáneos). */
  function close(
    gymId: number,
    id: number,
    c: { declaredCents: number; expectedCents: number; note: string | null },
  ): ShiftDetail {
    const differenceCents = c.declaredCents - c.expectedCents;
    const res = repo.closeShiftRow(db, id, {
      closedAt: clock.now().toISOString(),
      declaredCents: c.declaredCents,
      expectedCents: c.expectedCents,
      differenceCents,
      note: c.note,
    });
    if (res.changes === 0) {
      throw new AppError(409, 'SHIFT_ALREADY_CLOSED', 'El turno ya se encuentra cerrado.');
    }
    return get(gymId, id);
  }

  /** Turnos cerrados entre dos fechas locales (inclusivas), opcionalmente de un usuario. */
  function listClosed(gymId: number, o: { userId?: number; fromDate: string; toDate: string }): ShiftDetail[] {
    return repo
      .listClosedShifts(db, gymId, { userId: o.userId, fromUtc: dayStartUtc(o.fromDate), toUtc: dayEndUtc(o.toDate) })
      .map(detail);
  }

  return { current, open, requireOpenShiftId, listBetween, get, close, listClosed };
}

export type ShiftsService = ReturnType<typeof createShiftsService>;
