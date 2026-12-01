import { tx } from '../../shared/db/index.ts';
import { validationError } from '../../shared/errors/index.ts';
import { formatDate, formatDop } from '../../shared/format/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { MembershipState } from '../memberships/index.ts';
import type { MemberView } from '../members/index.ts';
import type { Plan } from '../plans/index.ts';
import * as repo from './repo.ts';
import type { PaymentInput } from './schemas.ts';

export interface PaymentView {
  id: number;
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
  expiresBefore: string | null;
  expiresAfter: string;
  status: 'ACTIVO' | 'ANULADO';
  voidedAt: string | null;
  voidedByName: string | null;
  voidReason: string | null;
  receiptStatus: 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';
}

export const paymentView = (p: repo.PaymentRow): PaymentView => ({
  id: p.id,
  memberId: p.member_id,
  memberName: p.member_name,
  planId: p.plan_id,
  planName: p.plan_name,
  durationDays: p.duration_days,
  amountCents: p.amount_cents,
  method: p.method,
  reference: p.reference,
  shiftId: p.shift_id,
  createdBy: p.created_by,
  createdByName: p.created_by_name,
  createdAt: p.created_at,
  expiresBefore: p.expires_before,
  expiresAfter: p.expires_after,
  status: p.status,
  voidedAt: p.voided_at,
  voidedByName: p.voided_by_name,
  voidReason: p.void_reason,
  receiptStatus: p.receipt_status,
});

/** Lo que payments necesita de los demás módulos (inyectado en la composición). */
export interface PaymentsDeps {
  getMember(gymId: number, id: number): MemberView;
  getPlan(gymId: number, id: number): Plan;
  requireOpenShiftId(gymId: number, userId: number): number;
  stateOf(gymId: number, memberId: number): MembershipState;
  extend(
    gymId: number,
    memberId: number,
    p: { days: number; planId: number; planName: string; paymentId: number; userId: number; userName: string },
  ): { expiresBefore: string | null; expiresAfter: string };
  getGymName(gymId: number): string;
}

export interface CreatePaymentResult {
  payment: PaymentView;
  membership: MembershipState;
  /** Fecha y hora hasta la que vale la membresía (23:59:59 hora local de Santo Domingo). */
  validUntil: string;
  receipt: { status: 'ENVIADO' | 'FALLIDO'; error: string | null };
  replay: boolean;
}

export function createPaymentsService(ctx: AppContext, deps: PaymentsDeps) {
  const { db, clock, mailer } = ctx;

  const validUntil = (expiresOn: string) => `${expiresOn}T23:59:59-04:00`;

  function result(row: repo.PaymentRow, replay: boolean): CreatePaymentResult {
    const status = row.receipt_status === 'ENVIADO' ? 'ENVIADO' : 'FALLIDO';
    return {
      payment: paymentView(row),
      membership: deps.stateOf(row.gym_id, row.member_id),
      validUntil: validUntil(row.expires_after),
      receipt: { status, error: row.receipt_error },
      replay,
    };
  }

  function create(
    session: { gymId: number; userId: number; name: string },
    input: PaymentInput,
    idempotencyKey: string | null,
  ): CreatePaymentResult {
    // Reintento con la misma clave (doble clic, red lenta): devuelve el cobro original sin duplicar.
    if (idempotencyKey) {
      const prior = repo.findByIdempotencyKey(db, session.gymId, idempotencyKey);
      if (prior) return result(prior, true);
    }

    const member = deps.getMember(session.gymId, input.memberId);
    const plan = deps.getPlan(session.gymId, input.planId);
    if (!plan.active) {
      throw validationError({ planId: 'El plan seleccionado está inactivo. Elige un plan activo.' });
    }
    const shiftId = deps.requireOpenShiftId(session.gymId, session.userId);
    const reference = input.method === 'TRANSFERENCIA' ? input.reference || null : null;

    // Pago + vigencia + evento del ledger: todo o nada.
    const paymentId = tx(db, () => {
      const id = repo.insertPayment(db, {
        gymId: session.gymId,
        memberId: member.id,
        memberName: member.fullName,
        planId: plan.id,
        planName: plan.name,
        durationDays: plan.durationDays,
        amountCents: plan.priceCents, // el monto siempre sale del plan, nunca del cliente
        method: input.method,
        reference,
        shiftId,
        createdBy: session.userId,
        createdByName: session.name,
        createdAt: clock.now().toISOString(),
        idempotencyKey,
      });
      const { expiresBefore, expiresAfter } = deps.extend(session.gymId, member.id, {
        days: plan.durationDays,
        planId: plan.id,
        planName: plan.name,
        paymentId: id,
        userId: session.userId,
        userName: session.name,
      });
      repo.setExpiry(db, id, expiresBefore, expiresAfter);
      return id;
    });

    // El comprobante nunca revierte ni bloquea el cobro: si falla queda marcado para auditoría.
    const row = repo.findPayment(db, session.gymId, paymentId)!;
    const mail = mailer.send({
      to: member.email,
      gymId: session.gymId,
      kind: 'COMPROBANTE',
      subject: `Comprobante de pago · ${deps.getGymName(session.gymId)}`,
      body: receiptBody(deps.getGymName(session.gymId), row),
    });
    repo.setReceipt(db, paymentId, mail.status, mail.error ?? null);
    return result(repo.findPayment(db, session.gymId, paymentId)!, false);
  }

  const list = (gymId: number, memberId: number | undefined, limit: number): PaymentView[] =>
    repo.listPayments(db, gymId, memberId, limit).map(paymentView);

  return { create, list };
}

export type PaymentsService = ReturnType<typeof createPaymentsService>;

function receiptBody(gymName: string, p: repo.PaymentRow): string {
  const lines = [
    `Hola ${p.member_name},`,
    '',
    `Recibimos tu pago en ${gymName}. Gracias.`,
    '',
    `Plan: ${p.plan_name} (${p.duration_days} días)`,
    `Monto: ${formatDop(p.amount_cents)}`,
    `Método: ${p.method === 'EFECTIVO' ? 'Efectivo' : 'Transferencia'}`,
  ];
  if (p.reference) lines.push(`Referencia / banco: ${p.reference}`);
  lines.push(
    `Membresía válida hasta: ${formatDate(p.expires_after)} (23:59)`,
    `Cobrado por: ${p.created_by_name}`,
    `Recibo n.º ${p.id}`,
  );
  return lines.join('\n');
}
