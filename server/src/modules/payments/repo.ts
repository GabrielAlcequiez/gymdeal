import { all, get, run } from '../../shared/db/index.ts';
import type { Db } from '../../shared/db/index.ts';

export interface PaymentRow {
  id: number;
  gym_id: number;
  member_id: number;
  member_name: string;
  plan_id: number;
  plan_name: string;
  duration_days: number;
  amount_cents: number;
  method: 'EFECTIVO' | 'TRANSFERENCIA';
  reference: string | null;
  shift_id: number;
  created_by: number;
  created_by_name: string;
  created_at: string;
  expires_before: string | null;
  expires_after: string;
  status: 'ACTIVO' | 'ANULADO';
  voided_at: string | null;
  voided_by: number | null;
  voided_by_name: string | null;
  void_reason: string | null;
  receipt_status: 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';
  receipt_error: string | null;
  idempotency_key: string | null;
}

export const findPayment = (db: Db, gymId: number, id: number) =>
  get<PaymentRow>(db, 'SELECT * FROM payments WHERE id = ? AND gym_id = ?', id, gymId);

export const findByIdempotencyKey = (db: Db, gymId: number, key: string) =>
  get<PaymentRow>(db, 'SELECT * FROM payments WHERE gym_id = ? AND idempotency_key = ?', gymId, key);

export const listPayments = (db: Db, gymId: number, memberId: number | undefined, limit: number) =>
  all<PaymentRow>(
    db,
    `SELECT * FROM payments WHERE gym_id = ? ${memberId ? 'AND member_id = ?' : ''}
     ORDER BY id DESC LIMIT ?`,
    gymId,
    ...(memberId ? [memberId] : []),
    limit,
  );

/** Efectivo VÁLIDO cobrado en un turno (transferencias y pagos anulados no cuentan). */
export const cashTotalForShift = (db: Db, gymId: number, shiftId: number): number =>
  get<{ s: number }>(
    db,
    `SELECT COALESCE(SUM(amount_cents), 0) AS s FROM payments
     WHERE gym_id = ? AND shift_id = ? AND method = 'EFECTIVO' AND status = 'ACTIVO'`,
    gymId,
    shiftId,
  )!.s;

export interface IncomeFilters {
  /** Instante UTC inclusivo / exclusivo; null = sin límite. */
  fromUtc: string | null;
  toUtc: string | null;
  userId?: number;
  method?: 'EFECTIVO' | 'TRANSFERENCIA';
  shiftId?: number;
}

/** Pagos VÁLIDOS (los anulados nunca cuentan como ingreso) que cumplen los filtros. */
export function queryIncome(db: Db, gymId: number, f: IncomeFilters) {
  const where = ["gym_id = ?", "status = 'ACTIVO'"];
  const params: (string | number)[] = [gymId];
  if (f.fromUtc) {
    where.push('created_at >= ?');
    params.push(f.fromUtc);
  }
  if (f.toUtc) {
    where.push('created_at < ?');
    params.push(f.toUtc);
  }
  if (f.userId) {
    where.push('created_by = ?');
    params.push(f.userId);
  }
  if (f.method) {
    where.push('method = ?');
    params.push(f.method);
  }
  if (f.shiftId) {
    where.push('shift_id = ?');
    params.push(f.shiftId);
  }
  return all<PaymentRow>(db, `SELECT * FROM payments WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC`, ...params);
}

export function insertPayment(
  db: Db,
  p: {
    gymId: number;
    memberId: number;
    memberName: string;
    planId: number;
    planName: string;
    durationDays: number;
    amountCents: number;
    method: 'EFECTIVO' | 'TRANSFERENCIA';
    reference: string | null;
    shiftId: number;
    createdBy: number;
    createdByName: string;
    createdAt: string;
    idempotencyKey: string | null;
  },
): number {
  return run(
    db,
    `INSERT INTO payments
       (gym_id, member_id, member_name, plan_id, plan_name, duration_days, amount_cents, method, reference,
        shift_id, created_by, created_by_name, created_at, expires_after, idempotency_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '1970-01-01', ?)`,
    p.gymId,
    p.memberId,
    p.memberName,
    p.planId,
    p.planName,
    p.durationDays,
    p.amountCents,
    p.method,
    p.reference,
    p.shiftId,
    p.createdBy,
    p.createdByName,
    p.createdAt,
    p.idempotencyKey,
  ).id;
}

export const setExpiry = (db: Db, id: number, before: string | null, after: string) =>
  run(db, 'UPDATE payments SET expires_before = ?, expires_after = ? WHERE id = ?', before, after, id);

/** Anulación (soft): el pago se conserva con quién, cuándo y por qué se anuló. */
export const markVoided = (db: Db, id: number, at: string, userId: number, userName: string, reason: string) =>
  run(
    db,
    `UPDATE payments SET status = 'ANULADO', voided_at = ?, voided_by = ?, voided_by_name = ?, void_reason = ?
     WHERE id = ? AND status = 'ACTIVO'`,
    at,
    userId,
    userName,
    reason,
    id,
  );

export const setReceipt =(db: Db, id: number, status: 'ENVIADO' | 'FALLIDO', error: string | null) =>
  run(db, 'UPDATE payments SET receipt_status = ?, receipt_error = ? WHERE id = ?', status, error, id);
