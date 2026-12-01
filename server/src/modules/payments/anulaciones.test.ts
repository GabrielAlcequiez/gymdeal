import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../../shared/time/clock.ts';
import {
  createMember,
  createPlan,
  createTestApp,
  openShift,
  pay,
  registerOwner,
  registerReceptionist,
  setMembershipExpiry,
} from '../../shared/testing/index.ts';
import type { Account, TestApp } from '../../shared/testing/index.ts';

async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  await openShift(t, rec);
  const plan = await createPlan(t, owner, { name: 'Mensualidad', durationDays: 30, priceDop: 1500 });
  const member = await createMember(t, rec, { fullName: 'Juan Pérez' });
  return { t, owner, rec, plan, member, today: t.clock.today() };
}

const REASON = 'Duplicado por error de digitación';
const voidPay = (t: TestApp, who: Account, id: number, reason: unknown = REASON) =>
  t.http().post(`/api/payments/${id}/void`).set(who.auth).send({ reason });
const adjust = (t: TestApp, who: Account, memberId: number, body: object) =>
  t.http().post(`/api/memberships/${memberId}/adjustment`).set(who.auth).send(body);
const one = <T>(t: TestApp, sql: string, ...p: (string | number)[]) => t.ctx.db.prepare(sql).get(...p) as T;
const state = async (t: TestApp, who: Account, id: number) => (await t.http().get(`/api/members/${id}`).set(who.auth).expect(200)).body;
const activeTotal = (t: TestApp) => one<{ s: number | null }>(t, "SELECT SUM(amount_cents) AS s FROM payments WHERE status = 'ACTIVO'").s ?? 0;

test('HU-06 E01 anulación con motivo: el pago queda Anulado (sin borrarse), fuera de los totales y con auditoría inmutable', async () => {
  const { t, owner, rec, plan, member } = await setup();
  const p = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal(activeTotal(t), 150000);

  t.clock.advanceMs(3600_000);
  const res = await voidPay(t, owner, p.payment.id).expect(200);
  assert.equal(res.body.payment.status, 'ANULADO');
  assert.equal(res.body.payment.voidReason, REASON);
  assert.equal(res.body.payment.voidedByName, owner.name);
  assert.equal(res.body.payment.voidedAt, t.clock.now().toISOString());

  const row = one<{ status: string; voided_by: number; amount_cents: number }>(t, 'SELECT * FROM payments WHERE id = ?', p.payment.id);
  assert.equal(row.status, 'ANULADO'); // el registro sigue en la base de datos
  assert.equal(row.voided_by, owner.userId);
  assert.equal(row.amount_cents, 150000); // y conserva su monto original
  assert.equal(activeTotal(t), 0); // pero ya no suma a los ingresos
});

test('HU-06 E02 al anular, la vigencia y el semáforo vuelven a lo que había antes de ese pago', async () => {
  const { t, owner, rec, plan, member, today } = await setup();

  // único pago → vuelve a Sin membresía / Rojo
  const only = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal((await state(t, rec, member.id)).status, 'VERDE');
  const r1 = await voidPay(t, owner, only.payment.id).expect(200);
  assert.equal(r1.body.membership.status, 'ROJO');
  assert.equal(r1.body.membership.expiresOn, null);
  const s1 = await state(t, rec, member.id);
  assert.equal(s1.statusLabel, 'Sin membresía activa');
  assert.equal(s1.planName, null);
  const blocked = await t.http().post('/api/checkin').set(rec.auth).send({ value: member.checkinCode }).expect(200);
  assert.equal(blocked.body.outcome, 'DENIED'); // el check-in refleja el cambio de inmediato

  // dos pagos → anular el último deja la vigencia del primero
  const a = await pay(t, rec, { memberId: member.id, planId: plan.id });
  const b = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal(b.payment.expiresAfter, addDays(today, 60));
  const r2 = await voidPay(t, owner, b.payment.id).expect(200);
  assert.equal(r2.body.membership.expiresOn, addDays(today, 30));
  assert.equal(r2.body.membership.status, 'VERDE');
  assert.equal(a.payment.expiresAfter, addDays(today, 30));

  // socio que estaba vencido antes del pago → vuelve a vencido, no a "sin membresía"
  const late = await createMember(t, rec);
  setMembershipExpiry(t, rec.gymId, late.id, addDays(today, -5));
  const lp = await pay(t, rec, { memberId: late.id, planId: plan.id });
  const r3 = await voidPay(t, owner, lp.payment.id).expect(200);
  assert.equal(r3.body.membership.status, 'ROJO');
  assert.equal(r3.body.membership.daysOverdue, 5);
});

test('HU-06 E03 ajuste manual de vencimiento: audita antes/después/motivo/usuario y no toca la caja', async () => {
  const { t, owner, rec, plan, member, today } = await setup();
  await pay(t, rec, { memberId: member.id, planId: plan.id });
  const payments = () => t.ctx.db.prepare('SELECT * FROM payments ORDER BY id').all();
  const shifts = () => t.ctx.db.prepare('SELECT * FROM shifts ORDER BY id').all();
  const beforePayments = JSON.stringify(payments());
  const beforeShifts = JSON.stringify(shifts());

  t.clock.advanceMs(60_000);
  const newDate = addDays(today, 45);
  const res = await adjust(t, owner, member.id, { expiresOn: newDate, reason: 'Días de cortesía por cierre del local' }).expect(200);
  assert.equal(res.body.change.expiresBefore, addDays(today, 30));
  assert.equal(res.body.change.expiresAfter, newDate);
  assert.equal(res.body.membership.expiresOn, newDate);
  assert.equal((await state(t, rec, member.id)).expiresOn, newDate);

  const events = (await t.http().get(`/api/memberships/${member.id}/events`).set(owner.auth).expect(200)).body.events;
  assert.equal(events[0].type, 'ADJUSTMENT');
  assert.equal(events[0].expiresBefore, addDays(today, 30));
  assert.equal(events[0].expiresAfter, newDate);
  assert.equal(events[0].reason, 'Días de cortesía por cierre del local');
  assert.equal(events[0].registeredBy, owner.name);
  assert.equal(events[0].createdAt, t.clock.now().toISOString());

  // ni pagos ni turnos/caja cambiaron
  assert.equal(JSON.stringify(payments()), beforePayments);
  assert.equal(JSON.stringify(shifts()), beforeShifts);
  assert.equal(activeTotal(t), 150000);

  // se puede llevar a una fecha pasada (error administrativo) y el semáforo se actualiza
  const past = await adjust(t, owner, member.id, { expiresOn: addDays(today, -2), reason: 'Corrección por error administrativo' }).expect(200);
  assert.equal(past.body.membership.status, 'ROJO');
});

test('HU-06 E04 el motivo es obligatorio y descriptivo (mín. 10 caracteres) en anulaciones y ajustes', async () => {
  const { t, owner, rec, plan, member, today } = await setup();
  const p = await pay(t, rec, { memberId: member.id, planId: plan.id });
  const expected = addDays(today, 30);

  for (const reason of [undefined, '', '    ', 'corto', '123456789', '   abcdefgh   ']) {
    // (un `undefined` explícito activaría el valor por defecto del helper: se envía sin motivo a mano)
    const v = await (reason === undefined
      ? t.http().post(`/api/payments/${p.payment.id}/void`).set(owner.auth).send({})
      : voidPay(t, owner, p.payment.id, reason)
    ).expect(400);
    assert.ok(v.body.error.fields.reason, `anulación con motivo ${JSON.stringify(reason)}`);
    const a = await adjust(t, owner, member.id, { expiresOn: addDays(today, 99), reason }).expect(400);
    assert.ok(a.body.error.fields.reason, `ajuste con motivo ${JSON.stringify(reason)}`);
  }
  // nada cambió
  assert.equal(one<{ status: string }>(t, 'SELECT status FROM payments WHERE id = ?', p.payment.id).status, 'ACTIVO');
  assert.equal((await state(t, rec, member.id)).expiresOn, expected);
  assert.equal(one<{ n: number }>(t, "SELECT COUNT(*) AS n FROM membership_events WHERE type = 'ADJUSTMENT'").n, 0);

  // fecha inválida
  const bad = await adjust(t, owner, member.id, { expiresOn: '31/12/2026', reason: 'Motivo suficientemente largo' }).expect(400);
  assert.ok(bad.body.error.fields.expiresOn);
  // exactamente 10 caracteres sí es válido
  await voidPay(t, owner, p.payment.id, '1234567890').expect(200);
});

test('HU-06 E05 solo el dueño puede anular o ajustar: la recepción recibe 403 y nada cambia', async () => {
  const { t, owner, rec, plan, member, today } = await setup();
  const p = await pay(t, rec, { memberId: member.id, planId: plan.id });

  await voidPay(t, rec, p.payment.id).expect(403);
  await adjust(t, rec, member.id, { expiresOn: addDays(today, 90), reason: 'Intento no autorizado' }).expect(403);
  await t.http().get(`/api/memberships/${member.id}/events`).set(rec.auth).expect(403);
  await t.http().post(`/api/payments/${p.payment.id}/void`).send({ reason: REASON }).expect(401);

  assert.equal(one<{ status: string }>(t, 'SELECT status FROM payments WHERE id = ?', p.payment.id).status, 'ACTIVO');
  assert.equal((await state(t, rec, member.id)).expiresOn, addDays(today, 30));
  // el dueño de otro gimnasio tampoco puede tocar este pago
  const other = await registerOwner(t);
  await voidPay(t, other, p.payment.id).expect(404);
  await adjust(t, other, member.id, { expiresOn: addDays(today, 90), reason: 'Intento de otro gimnasio' }).expect(404);
  assert.ok(owner.userId);
});

test('HU-06 E06 un pago anulado no se puede anular otra vez ni editar, y muestra quién, cuándo y por qué', async () => {
  const { t, owner, rec, plan, member } = await setup();
  const p = await pay(t, rec, { memberId: member.id, planId: plan.id });
  await voidPay(t, owner, p.payment.id).expect(200);

  const again = await voidPay(t, owner, p.payment.id, 'Otro motivo distinto para anular').expect(409);
  assert.equal(again.body.error.code, 'PAYMENT_ALREADY_VOIDED');

  const history = (await t.http().get('/api/payments').query({ memberId: member.id }).set(rec.auth).expect(200)).body.payments;
  assert.equal(history[0].status, 'ANULADO');
  assert.equal(history[0].voidedByName, owner.name);
  assert.equal(history[0].voidReason, REASON); // el primer motivo no se sobrescribe
  assert.ok(history[0].voidedAt);
  assert.equal(one<{ n: number }>(t, "SELECT COUNT(*) AS n FROM membership_events WHERE voided_at IS NOT NULL").n, 1);
});

test('HU-06 E07 regla LIFO: no se puede anular un pago antiguo si hay pagos posteriores', async () => {
  const { t, owner, rec, plan, member, today } = await setup();
  const first = await pay(t, rec, { memberId: member.id, planId: plan.id });
  const second = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal((await state(t, rec, member.id)).expiresOn, addDays(today, 60));

  const blocked = await voidPay(t, owner, first.payment.id).expect(409);
  assert.equal(blocked.body.error.code, 'VOID_NOT_LATEST');
  assert.match(blocked.body.error.message, /más reciente/);
  assert.equal(one<{ status: string }>(t, 'SELECT status FROM payments WHERE id = ?', first.payment.id).status, 'ACTIVO');
  assert.equal((await state(t, rec, member.id)).expiresOn, addDays(today, 60)); // sin desfases

  // en orden inverso sí se puede
  await voidPay(t, owner, second.payment.id).expect(200);
  await voidPay(t, owner, first.payment.id).expect(200);
  assert.equal((await state(t, rec, member.id)).expiresOn, null);

  // un ajuste de vigencia posterior también protege al pago anterior
  const third = await pay(t, rec, { memberId: member.id, planId: plan.id });
  await adjust(t, owner, member.id, { expiresOn: addDays(today, 100), reason: 'Ajuste manual por cortesía' }).expect(200);
  const afterAdjust = await voidPay(t, owner, third.payment.id).expect(409);
  assert.equal(afterAdjust.body.error.code, 'VOID_NOT_LATEST');
});
