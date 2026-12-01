import { all, get, run } from '../../shared/db/index.ts';
import type { Db } from '../../shared/db/index.ts';

export interface PlanRow {
  id: number;
  gym_id: number;
  name: string;
  name_key: string;
  duration_days: number;
  price_cents: number;
  active: number;
  created_at: string;
  updated_at: string;
}

export const listPlans = (db: Db, gymId: number, onlyActive: boolean) =>
  all<PlanRow>(
    db,
    `SELECT * FROM plans WHERE gym_id = ? ${onlyActive ? 'AND active = 1' : ''}
     ORDER BY active DESC, duration_days, name COLLATE NOCASE`,
    gymId,
  );

/** Siempre filtra por gimnasio: un plan de otro gimnasio no existe para el llamador. */
export const findPlan = (db: Db, gymId: number, id: number) =>
  get<PlanRow>(db, 'SELECT * FROM plans WHERE id = ? AND gym_id = ?', id, gymId);

export const findByKey = (db: Db, gymId: number, nameKey: string) =>
  get<PlanRow>(db, 'SELECT * FROM plans WHERE gym_id = ? AND name_key = ?', gymId, nameKey);

export const insertPlan = (
  db: Db,
  p: { gymId: number; name: string; nameKey: string; durationDays: number; priceCents: number; at: string },
) =>
  run(
    db,
    `INSERT INTO plans (gym_id, name, name_key, duration_days, price_cents, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    p.gymId,
    p.name,
    p.nameKey,
    p.durationDays,
    p.priceCents,
    p.at,
    p.at,
  ).id;

export const updatePlan = (
  db: Db,
  id: number,
  p: { name: string; nameKey: string; durationDays: number; priceCents: number; at: string },
) =>
  run(
    db,
    'UPDATE plans SET name = ?, name_key = ?, duration_days = ?, price_cents = ?, updated_at = ? WHERE id = ?',
    p.name,
    p.nameKey,
    p.durationDays,
    p.priceCents,
    p.at,
    id,
  );

export const setActive = (db: Db, id: number, active: boolean, at: string) =>
  run(db, 'UPDATE plans SET active = ?, updated_at = ? WHERE id = ?', active ? 1 : 0, at, id);
