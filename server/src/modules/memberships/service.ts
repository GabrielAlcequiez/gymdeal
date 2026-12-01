import { all, get, run } from '../../shared/db/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { AppError } from '../../shared/errors/index.ts';
import { addDays, diffDays } from '../../shared/time/clock.ts';

export type Light = 'VERDE' | 'AMARILLO' | 'ROJO';

export interface MembershipState {
  status: Light;
  /** Fecha local de vencimiento (YYYY-MM-DD) o null si nunca tuvo membresía. */
  expiresOn: string | null;
  /** Días restantes (0 = vence hoy). null si no hay membresía o ya venció. */
  daysLeft: number | null;
  /** Días de atraso si ya venció. */
  daysOverdue: number | null;
  /** Texto corto para mostrar: "Vence en 2 días", "Vencida hace 5 días"… */
  label: string;
  planName: string | null;
}

const plural = (n: number) => (n === 1 ? '1 día' : `${n} días`);

/**
 * Semáforo único de la aplicación.
 *  - VERDE: más de 3 días restantes.
 *  - AMARILLO: de 0 a 3 días (0 = "vence hoy", todavía vigente).
 *  - ROJO: ya venció, o nunca tuvo membresía.
 */
export function statusOf(expiresOn: string | null, today: string): Omit<MembershipState, 'planName'> {
  if (!expiresOn) {
    return { status: 'ROJO', expiresOn: null, daysLeft: null, daysOverdue: null, label: 'Sin membresía activa' };
  }
  const left = diffDays(expiresOn, today);
  if (left < 0) {
    return {
      status: 'ROJO',
      expiresOn,
      daysLeft: null,
      daysOverdue: -left,
      label: `Vencida hace ${plural(-left)}`,
    };
  }
  if (left <= 3) {
    return {
      status: 'AMARILLO',
      expiresOn,
      daysLeft: left,
      daysOverdue: null,
      label: left === 0 ? 'Vence hoy' : `Vence en ${plural(left)}`,
    };
  }
  return { status: 'VERDE', expiresOn, daysLeft: left, daysOverdue: null, label: `Vigente · vence en ${plural(left)}` };
}

interface Row {
  member_id: number;
  expires_on: string | null;
  plan_name: string | null;
}

export function createMembershipsService(ctx: AppContext) {
  const { db, clock } = ctx;

  /** Estado de varios socios del gimnasio en una consulta (sin fila = sin membresía). */
  function statesFor(gymId: number, memberIds: number[]): Map<number, MembershipState> {
    const out = new Map<number, MembershipState>();
    const today = clock.today();
    const rows = new Map<number, Row>();
    if (memberIds.length > 0) {
      const marks = memberIds.map(() => '?').join(',');
      for (const r of all<Row>(
        db,
        `SELECT member_id, expires_on, plan_name FROM memberships WHERE gym_id = ? AND member_id IN (${marks})`,
        gymId,
        ...memberIds,
      )) {
        rows.set(r.member_id, r);
      }
    }
    for (const id of memberIds) {
      const r = rows.get(id);
      out.set(id, { ...statusOf(r?.expires_on ?? null, today), planName: r?.plan_name ?? null });
    }
    return out;
  }

  function stateOf(gymId: number, memberId: number): MembershipState {
    return statesFor(gymId, [memberId]).get(memberId)!;
  }

  /**
   * Extiende la vigencia por un pago.
   *  - Membresía vencida o inexistente: cuenta desde hoy.
   *  - Membresía vigente (incluye "vence hoy"): suma los días a su vencimiento actual,
   *    sin perder los días restantes.
   * NO abre transacción: el llamador (payments) la envuelve junto con el pago.
   */
  function extend(
    gymId: number,
    memberId: number,
    p: { days: number; planId: number; planName: string; paymentId: number; userId: number; userName: string },
  ): { expiresBefore: string | null; expiresAfter: string } {
    const today = clock.today();
    const now = clock.now().toISOString();
    const row = get<{ expires_on: string | null }>(
      db,
      'SELECT expires_on FROM memberships WHERE member_id = ? AND gym_id = ?',
      memberId,
      gymId,
    );
    const before = row?.expires_on ?? null;
    const base = before && before >= today ? before : today;
    const after = addDays(base, p.days);
    run(
      db,
      `INSERT INTO membership_events
         (gym_id, member_id, type, payment_id, expires_before, expires_after, plan_id, plan_name, created_by, created_by_name, created_at)
       VALUES (?, ?, 'PAYMENT', ?, ?, ?, ?, ?, ?, ?, ?)`,
      gymId,
      memberId,
      p.paymentId,
      before,
      after,
      p.planId,
      p.planName,
      p.userId,
      p.userName,
      now,
    );
    run(
      db,
      `INSERT INTO memberships (member_id, gym_id, expires_on, plan_id, plan_name, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (member_id) DO UPDATE SET
         expires_on = excluded.expires_on, plan_id = excluded.plan_id,
         plan_name = excluded.plan_name, updated_at = excluded.updated_at`,
      memberId,
      gymId,
      after,
      p.planId,
      p.planName,
      now,
    );
    return { expiresBefore: before, expiresAfter: after };
  }

  interface EventRow {
    id: number;
    type: 'PAYMENT' | 'ADJUSTMENT';
    payment_id: number | null;
    expires_before: string | null;
    expires_after: string;
    plan_id: number | null;
    plan_name: string | null;
    reason: string | null;
    created_by_name: string | null;
    created_at: string;
    voided_at: string | null;
    void_reason: string | null;
  }

  /**
   * Revierte el efecto de un pago anulado sobre la vigencia. Solo se puede revertir el
   * ÚLTIMO movimiento vigente del socio (pagos o ajustes posteriores lo impiden), porque
   * los días de un pago se acumulan sobre los anteriores.
   * NO abre transacción: el llamador (payments) la envuelve junto con la anulación.
   */
  function revertPayment(
    gymId: number,
    memberId: number,
    paymentId: number,
    p: { userId: number; reason: string; userName: string },
  ): { expiresOn: string | null } {
    const ev = get<EventRow>(
      db,
      `SELECT * FROM membership_events
       WHERE gym_id = ? AND member_id = ? AND payment_id = ? AND type = 'PAYMENT' AND voided_at IS NULL`,
      gymId,
      memberId,
      paymentId,
    );
    if (!ev) {
      throw new AppError(409, 'PAYMENT_NOT_REVERTIBLE', 'Este pago no tiene un movimiento de vigencia vigente que revertir.');
    }
    const later = get<{ id: number }>(
      db,
      'SELECT id FROM membership_events WHERE gym_id = ? AND member_id = ? AND id > ? AND voided_at IS NULL LIMIT 1',
      gymId,
      memberId,
      ev.id,
    );
    if (later) {
      throw new AppError(
        409,
        'VOID_NOT_LATEST',
        'Este socio tiene movimientos posteriores (pagos o ajustes de vigencia). Anula primero el pago más reciente, en orden inverso.',
      );
    }
    const now = clock.now().toISOString();
    run(db, 'UPDATE membership_events SET voided_at = ?, voided_by = ?, void_reason = ? WHERE id = ?', now, p.userId, p.reason, ev.id);
    // el plan visible vuelve al del movimiento anterior vigente (si existe)
    const prev = get<EventRow>(
      db,
      `SELECT * FROM membership_events
       WHERE gym_id = ? AND member_id = ? AND id < ? AND voided_at IS NULL AND plan_id IS NOT NULL
       ORDER BY id DESC LIMIT 1`,
      gymId,
      memberId,
      ev.id,
    );
    run(
      db,
      'UPDATE memberships SET expires_on = ?, plan_id = ?, plan_name = ?, updated_at = ? WHERE member_id = ? AND gym_id = ?',
      ev.expires_before,
      prev?.plan_id ?? null,
      prev?.plan_name ?? null,
      now,
      memberId,
      gymId,
    );
    return { expiresOn: ev.expires_before };
  }

  /**
   * Ajuste manual de la fecha de vencimiento (cortesía, cierre del local, error administrativo).
   * Deja evento de auditoría y NO toca pagos ni caja.
   */
  function adjust(
    gymId: number,
    memberId: number,
    p: { expiresOn: string; reason: string; userId: number; userName: string },
  ): { expiresBefore: string | null; expiresAfter: string } {
    const now = clock.now().toISOString();
    const row = get<{ expires_on: string | null }>(
      db,
      'SELECT expires_on FROM memberships WHERE member_id = ? AND gym_id = ?',
      memberId,
      gymId,
    );
    const before = row?.expires_on ?? null;
    run(
      db,
      `INSERT INTO membership_events
         (gym_id, member_id, type, expires_before, expires_after, reason, created_by, created_by_name, created_at)
       VALUES (?, ?, 'ADJUSTMENT', ?, ?, ?, ?, ?, ?)`,
      gymId,
      memberId,
      before,
      p.expiresOn,
      p.reason,
      p.userId,
      p.userName,
      now,
    );
    run(
      db,
      `INSERT INTO memberships (member_id, gym_id, expires_on, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (member_id) DO UPDATE SET expires_on = excluded.expires_on, updated_at = excluded.updated_at`,
      memberId,
      gymId,
      p.expiresOn,
      now,
    );
    return { expiresBefore: before, expiresAfter: p.expiresOn };
  }

  /** Auditoría de vigencia de un socio, más reciente primero. */
  function events(gymId: number, memberId: number) {
    return all<EventRow>(
      db,
      'SELECT * FROM membership_events WHERE gym_id = ? AND member_id = ? ORDER BY id DESC',
      gymId,
      memberId,
    ).map((e) => ({
      id: e.id,
      type: e.type,
      paymentId: e.payment_id,
      expiresBefore: e.expires_before,
      expiresAfter: e.expires_after,
      planName: e.plan_name,
      reason: e.reason,
      registeredBy: e.created_by_name,
      createdAt: e.created_at,
      voidedAt: e.voided_at,
    }));
  }

  return { statusOf, statesFor, stateOf, extend, revertPayment, adjust, events };
}

export type MembershipsService = ReturnType<typeof createMembershipsService>;
