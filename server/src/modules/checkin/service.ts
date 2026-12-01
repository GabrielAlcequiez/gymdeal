import { all, get, run } from '../../shared/db/index.ts';
import { notFound, validationError } from '../../shared/errors/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { MemberView } from '../members/index.ts';

/** Ventana en la que una segunda lectura del mismo socio no duplica la asistencia. */
export const DUPLICATE_WINDOW_MS = 60_000;

export interface CheckinResult {
  outcome: 'ALLOWED' | 'DENIED';
  status: 'VERDE' | 'AMARILLO' | 'ROJO';
  message: string;
  member: { id: number; fullName: string; document: string; checkinCode: string; planName: string | null };
  expiresOn: string | null;
  daysLeft: number | null;
  daysOverdue: number | null;
  /** true si ya se había registrado la asistencia hace menos de 1 minuto. */
  alreadyRegistered: boolean;
  /** En Rojo: ofrece el acceso directo para cobrar. */
  canPay: boolean;
  checkedInAt: string | null;
}

export interface CheckinRow {
  id: number;
  member_id: number;
  member_name: string;
  status: 'VERDE' | 'AMARILLO';
  expires_on: string;
  created_by_name: string;
  created_at: string;
}

export interface CheckinDeps {
  findForCheckin(gymId: number, value: string): MemberView | undefined;
  getMember(gymId: number, id: number): MemberView;
}

const plural = (n: number) => (n === 1 ? '1 día' : `${n} días`);

export function createCheckinService(ctx: AppContext, deps: CheckinDeps) {
  const { db, clock } = ctx;

  function messageFor(m: MemberView): string {
    if (m.status === 'VERDE') return 'Acceso permitido';
    if (m.status === 'AMARILLO') return m.daysLeft === 0 ? 'Membresía vence hoy' : `Membresía vence en ${plural(m.daysLeft!)}`;
    return m.daysOverdue === null ? 'Sin membresía activa' : `Membresía vencida: ${plural(m.daysOverdue)} de atraso`;
  }

  function validate(session: { gymId: number; userId: number; name: string }, raw: unknown): CheckinResult {
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) throw validationError({ value: 'Ingresa un documento o código válido' });

    const m = deps.findForCheckin(session.gymId, value);
    if (!m) throw notFound('Socio no encontrado', 'MEMBER_NOT_FOUND');

    const base = {
      status: m.status,
      member: { id: m.id, fullName: m.fullName, document: m.document, checkinCode: m.checkinCode, planName: m.planName },
      expiresOn: m.expiresOn,
      daysLeft: m.daysLeft,
      daysOverdue: m.daysOverdue,
    };

    if (m.status === 'ROJO') {
      // Rojo: se bloquea el acceso y no se registra asistencia válida
      return { ...base, outcome: 'DENIED', message: messageFor(m), alreadyRegistered: false, canPay: true, checkedInAt: null };
    }

    const now = clock.now();
    const last = get<{ created_at: string }>(
      db,
      'SELECT created_at FROM checkins WHERE gym_id = ? AND member_id = ? ORDER BY id DESC LIMIT 1',
      session.gymId,
      m.id,
    );
    if (last && now.getTime() - new Date(last.created_at).getTime() < DUPLICATE_WINDOW_MS) {
      // lectura accidental repetida: muestra el semáforo sin duplicar la asistencia
      return {
        ...base,
        outcome: 'ALLOWED',
        message: 'Asistencia ya registrada hace unos instantes',
        alreadyRegistered: true,
        canPay: false,
        checkedInAt: last.created_at,
      };
    }
    run(
      db,
      `INSERT INTO checkins (gym_id, member_id, member_name, status, expires_on, created_by, created_by_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      session.gymId,
      m.id,
      m.fullName,
      m.status,
      m.expiresOn!,
      session.userId,
      session.name,
      now.toISOString(),
    );
    return { ...base, outcome: 'ALLOWED', message: messageFor(m), alreadyRegistered: false, canPay: false, checkedInAt: now.toISOString() };
  }

  /** Historial de asistencias de un socio del gimnasio, más reciente primero. */
  function history(gymId: number, memberId: number, limit: number) {
    deps.getMember(gymId, memberId); // 404 si el socio no es de este gimnasio
    return all<CheckinRow>(
      db,
      `SELECT id, member_id, member_name, status, expires_on, created_by_name, created_at
       FROM checkins WHERE gym_id = ? AND member_id = ? ORDER BY id DESC LIMIT ?`,
      gymId,
      memberId,
      limit,
    ).map((r) => ({
      id: r.id,
      memberId: r.member_id,
      memberName: r.member_name,
      status: r.status,
      expiresOn: r.expires_on,
      registeredBy: r.created_by_name,
      createdAt: r.created_at,
    }));
  }

  /** Accesos permitidos entre dos instantes UTC [from, to) — lo usa el dashboard (HU-10). */
  function countAllowed(gymId: number, fromUtc: string, toUtc: string): number {
    return get<{ n: number }>(
      db,
      'SELECT COUNT(*) AS n FROM checkins WHERE gym_id = ? AND created_at >= ? AND created_at < ?',
      gymId,
      fromUtc,
      toUtc,
    )!.n;
  }

  return { validate, history, countAllowed };
}

export type CheckinService = ReturnType<typeof createCheckinService>;
