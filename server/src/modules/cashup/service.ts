import { forbidden } from '../../shared/errors/index.ts';
import type { Role } from '../../shared/auth/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { ShiftDetail } from '../shifts/index.ts';

export type CashStatus = 'CUADRADO' | 'FALTANTE' | 'SOBRANTE';

/** Lo que cashup necesita de shifts y payments (inyectado en la composición). */
export interface CashupDeps {
  getShift(gymId: number, id: number): ShiftDetail;
  closeShift(
    gymId: number,
    id: number,
    c: { declaredCents: number; expectedCents: number; note: string | null },
  ): ShiftDetail;
  listClosed(gymId: number, o: { userId?: number; fromDate: string; toDate: string }): ShiftDetail[];
  cashForShift(gymId: number, shiftId: number): number;
}

/** Vista COMPLETA, solo para el dueño: incluye lo esperado por el sistema y la diferencia. */
export interface OwnerClosing {
  shiftId: number;
  userId: number;
  userName: string;
  openedAt: string;
  closedAt: string;
  declaredCents: number;
  expectedCents: number;
  differenceCents: number;
  status: CashStatus;
  note: string | null;
}

/** Vista LIMITADA para recepción: fecha, hora y monto declarado; nunca lo esperado ni la diferencia. */
export interface StaffClosing {
  shiftId: number;
  openedAt: string;
  closedAt: string;
  declaredCents: number;
}

const statusOf = (diff: number): CashStatus => (diff === 0 ? 'CUADRADO' : diff < 0 ? 'FALTANTE' : 'SOBRANTE');

const ownerView = (s: ShiftDetail): OwnerClosing => ({
  shiftId: s.id,
  userId: s.userId,
  userName: s.userName,
  openedAt: s.openedAt,
  closedAt: s.closedAt!,
  declaredCents: s.declaredCents!,
  expectedCents: s.expectedCents!,
  differenceCents: s.differenceCents!,
  status: statusOf(s.differenceCents!),
  note: s.note,
});

const staffView = (s: ShiftDetail): StaffClosing => ({
  shiftId: s.id,
  openedAt: s.openedAt,
  closedAt: s.closedAt!,
  declaredCents: s.declaredCents!,
});

export function createCashupService(ctx: AppContext, deps: CashupDeps) {
  /**
   * Cierra un turno con la declaración del efectivo físico contado.
   * El efectivo esperado se calcula SOLO con cobros en efectivo válidos del turno
   * (no mezcla transferencias ni pagos anulados).
   */
  function closeShift(
    session: { gymId: number; userId: number; role: Role },
    shiftId: number,
    input: { declaredCash: number; note: string | null },
  ) {
    const shift = deps.getShift(session.gymId, shiftId); // 404 si es de otro gimnasio
    if (session.role !== 'OWNER' && shift.userId !== session.userId) {
      throw forbidden('Solo puedes cerrar tu propio turno.');
    }
    const expected = deps.cashForShift(session.gymId, shiftId);
    const closed = deps.closeShift(session.gymId, shiftId, {
      declaredCents: input.declaredCash,
      expectedCents: expected,
      note: input.note,
    });
    return session.role === 'OWNER' ? ownerView(closed) : staffView(closed);
  }

  /** Dueño: todos los cierres con diferencias. Recepción: solo los suyos, sin lo calculado. */
  function listClosings(session: { gymId: number; userId: number; role: Role }, fromDate: string, toDate: string) {
    if (session.role === 'OWNER') {
      return { closings: deps.listClosed(session.gymId, { fromDate, toDate }).map(ownerView) };
    }
    return { closings: deps.listClosed(session.gymId, { userId: session.userId, fromDate, toDate }).map(staffView) };
  }

  return { closeShift, listClosings, today: () => ctx.clock.today() };
}

export type CashupService = ReturnType<typeof createCashupService>;
