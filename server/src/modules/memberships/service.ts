import { all } from '../../shared/db/index.ts';
import type { AppContext } from '../../shared/context.ts';
import { diffDays } from '../../shared/time/clock.ts';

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

  return { statusOf, statesFor, stateOf };
}

export type MembershipsService = ReturnType<typeof createMembershipsService>;
