import { all, get, run } from '../../shared/db/index.ts';
import type { Db } from '../../shared/db/index.ts';

export interface ShiftRow {
  id: number;
  gym_id: number;
  user_id: number;
  user_name: string;
  opened_at: string;
  closed_at: string | null;
  declared_cash_cents: number | null;
  expected_cash_cents: number | null;
  difference_cents: number | null;
  note: string | null;
}

export const findOpenShift = (db: Db, gymId: number, userId: number) =>
  get<ShiftRow>(db, 'SELECT * FROM shifts WHERE gym_id = ? AND user_id = ? AND closed_at IS NULL', gymId, userId);

export const findShift = (db: Db, gymId: number, id: number) =>
  get<ShiftRow>(db, 'SELECT * FROM shifts WHERE id = ? AND gym_id = ?', id, gymId);

/**
 * Cierra un turno guardando la declaración. El `closed_at IS NULL` hace el cierre atómico:
 * si dos peticiones compiten, solo una cambia filas.
 */
export const closeShiftRow = (
  db: Db,
  id: number,
  c: { closedAt: string; declaredCents: number; expectedCents: number; differenceCents: number; note: string | null },
) =>
  run(
    db,
    `UPDATE shifts SET closed_at = ?, declared_cash_cents = ?, expected_cash_cents = ?, difference_cents = ?, note = ?
     WHERE id = ? AND closed_at IS NULL`,
    c.closedAt,
    c.declaredCents,
    c.expectedCents,
    c.differenceCents,
    c.note,
    id,
  );

/** Turnos cerrados del gimnasio (opcionalmente de un usuario) cerrados en [from, to). */
export function listClosedShifts(db: Db, gymId: number, o: { userId?: number; fromUtc: string; toUtc: string }) {
  return all<ShiftRow>(
    db,
    `SELECT * FROM shifts
     WHERE gym_id = ? AND closed_at IS NOT NULL AND closed_at >= ? AND closed_at < ? ${o.userId ? 'AND user_id = ?' : ''}
     ORDER BY closed_at DESC, id DESC`,
    gymId,
    o.fromUtc,
    o.toUtc,
    ...(o.userId ? [o.userId] : []),
  );
}

/** Turnos abiertos dentro de un rango de instantes UTC [from, to). */
export const listShiftsOpenedBetween = (db: Db, gymId: number, fromUtc: string, toUtc: string) =>
  all<ShiftRow>(
    db,
    'SELECT * FROM shifts WHERE gym_id = ? AND opened_at >= ? AND opened_at < ? ORDER BY opened_at DESC, id DESC',
    gymId,
    fromUtc,
    toUtc,
  );

export const insertShift =(db: Db, gymId: number, userId: number, userName: string, openedAt: string) =>
  run(
    db,
    'INSERT INTO shifts (gym_id, user_id, user_name, opened_at) VALUES (?, ?, ?, ?)',
    gymId,
    userId,
    userName,
    openedAt,
  ).id;
