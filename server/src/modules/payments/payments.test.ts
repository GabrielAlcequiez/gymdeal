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
import type { TestApp } from '../../shared/testing/index.ts';

/** Gimnasio listo para cobrar: dueño y recepción con turno abierto, plan de 30 días a RD$1,500 y un socio. */
async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  await openShift(t, rec);
  await openShift(t, owner);
  const plan = await createPlan(t, owner, { name: 'Mensualidad', durationDays: 30, priceDop: 1500 });
  const member = await createMember(t, rec, { fullName: 'Juan Pérez', email: 'juan@mail.com' });
  return { t, owner, rec, plan, member, today: t.clock.today() };
}

const sqlOne = <T>(t: TestApp, sql: string, ...p: (string | number)[]) => t.ctx.db.prepare(sql).get(...p) as T;
const countPayments = (t: TestApp) => sqlOne<{ n: number }>(t, 'SELECT COUNT(*) AS n FROM payments').n;
const memberState = async (t: TestApp, who: { auth: Record<string, string> }, id: number) =>
  (await t.http().get(`/api/members/${id}`).set(who.auth).expect(200)).body;

test('HU-05 E01 pago de socio nuevo o vencido: la vigencia se cuenta desde la fecha de pago y llega el comprobante', async () => {
  const { t, rec, plan, member, today } = await setup();

  // socio sin membresía previa
  const first = await pay(t, rec, { memberId: member.id, planId: plan.id, method: 'EFECTIVO' });
  assert.equal(first.payment.expiresBefore, null);
  assert.equal(first.payment.expiresAfter, addDays(today, 30));
  assert.equal(first.membership.expiresOn, addDays(today, 30));
  assert.equal(first.payment.createdByName, rec.name);
  assert.equal(first.payment.status, 'ACTIVO');

  // socio con membresía vencida hace 8 días: reinicia desde hoy, no desde el vencimiento viejo
  const expired = await createMember(t, rec);
  setMembershipExpiry(t, rec.gymId, expired.id, addDays(today, -8));
  const second = await pay(t, rec, { memberId: expired.id, planId: plan.id });
  assert.equal(second.payment.expiresBefore, addDays(today, -8));
  assert.equal(second.payment.expiresAfter, addDays(today, 30));

  // comprobante enviado al correo del socio
  const mails = t.ctx.mailer.list({ to: 'juan@mail.com', kind: 'COMPROBANTE' });
  assert.equal(mails.length, 1);
  assert.equal(mails[0].status, 'ENVIADO');
  assert.match(mails[0].body, /RD\$1,500\.00/);
  assert.match(mails[0].body, /Mensualidad/);
  assert.equal(first.receipt.status, 'ENVIADO');
  const row = sqlOne<{ created_at: string; created_by: number }>(t, 'SELECT created_at, created_by FROM payments WHERE id = ?', first.payment.id);
  assert.equal(row.created_by, rec.userId);
  assert.equal(row.created_at, t.clock.now().toISOString()); // fecha y hora exactas
});

test('HU-05 E02 renovación anticipada: se acumulan los días sobre el vencimiento actual', async () => {
  const { t, rec, plan, today } = await setup();
  for (const [offset, label] of [[2, 'amarillo'], [20, 'verde'], [0, 'vence hoy']] as const) {
    const m = await createMember(t, rec, { fullName: `Socio ${label}` });
    const current = addDays(today, offset);
    setMembershipExpiry(t, rec.gymId, m.id, current);
    const res = await pay(t, rec, { memberId: m.id, planId: plan.id });
    assert.equal(res.payment.expiresBefore, current, label);
    assert.equal(res.payment.expiresAfter, addDays(current, 30), label); // no se pierden los días restantes
  }
});

test('HU-05 E03 el monto sale del plan, no del cliente, y el pago guarda una copia histórica', async () => {
  const { t, owner, rec, plan, member } = await setup();
  // intentar forzar un descuento enviando un monto propio: se ignora
  const res = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.id, planId: plan.id, method: 'EFECTIVO', amount: 1, amountCents: 1 }).expect(201);
  assert.equal(res.body.payment.amountCents, 150000);
  assert.equal(sqlOne<{ amount_cents: number }>(t, 'SELECT amount_cents FROM payments WHERE id = ?', res.body.payment.id).amount_cents, 150000);

  // si el dueño cambia la tarifa después, el pago anterior conserva su monto
  await t.http().put(`/api/plans/${plan.id}`).set(owner.auth).send({ name: 'Mensualidad', durationDays: 30, priceDop: 2000 }).expect(200);
  assert.equal(sqlOne<{ amount_cents: number }>(t, 'SELECT amount_cents FROM payments WHERE id = ?', res.body.payment.id).amount_cents, 150000);
});

test('HU-05 E04 sin socio, plan activo o método: bloquea, señala los campos y no crea nada', async () => {
  const { t, owner, rec, plan, member } = await setup();
  const inactive = await createPlan(t, owner, { name: 'Archivado' });
  await t.http().post(`/api/plans/${inactive.id}/deactivate`).set(owner.auth).expect(200);
  setMembershipExpiry(t, rec.gymId, member.id, addDays(t.clock.today(), 5));

  const empty = await t.http().post('/api/payments').set(rec.auth).send({}).expect(400);
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['memberId', 'method', 'planId']);
  const noMethod = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.id, planId: plan.id }).expect(400);
  assert.ok(noMethod.body.error.fields.method);
  const badMethod = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.id, planId: plan.id, method: 'TARJETA' }).expect(400);
  assert.ok(badMethod.body.error.fields.method);
  const archived = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.id, planId: inactive.id, method: 'EFECTIVO' }).expect(400);
  assert.match(archived.body.error.fields.planId, /inactivo/);

  assert.equal(countPayments(t), 0);
  assert.equal((await memberState(t, rec, member.id)).expiresOn, addDays(t.clock.today(), 5)); // vigencia intacta
});

test('HU-05 E05 transferencia: referencia (máx. 50) asociada al pago y al comprobante', async () => {
  const { t, rec, plan, member } = await setup();
  const ref = 'Banreservas 0045-8812';
  const res = await pay(t, rec, { memberId: member.id, planId: plan.id, method: 'TRANSFERENCIA', reference: ref });
  assert.equal(res.payment.reference, ref);
  assert.equal(sqlOne<{ reference: string }>(t, 'SELECT reference FROM payments WHERE id = ?', res.payment.id).reference, ref);
  assert.match(t.ctx.mailer.list({ kind: 'COMPROBANTE' })[0].body, /Referencia \/ banco: Banreservas 0045-8812/);

  const justRight = 'x'.repeat(50);
  await pay(t, rec, { memberId: member.id, planId: plan.id, method: 'TRANSFERENCIA', reference: justRight });
  const tooLong = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.id, planId: plan.id, method: 'TRANSFERENCIA', reference: 'x'.repeat(51) }).expect(400);
  assert.match(tooLong.body.error.fields.reference, /50 caracteres/);
  // en efectivo la referencia no se guarda
  const cash = await pay(t, rec, { memberId: member.id, planId: plan.id, method: 'EFECTIVO', reference: 'ignorada' });
  assert.equal(cash.payment.reference, null);
});

test('HU-05 E06 idempotencia: reintentos con la misma clave no duplican el cobro ni suman días dos veces', async () => {
  const { t, rec, plan, member, today } = await setup();
  const key = 'form-123';
  const [a, b] = await Promise.all([
    pay(t, rec, { memberId: member.id, planId: plan.id }, key),
    pay(t, rec, { memberId: member.id, planId: plan.id }, key),
  ]);
  const again = await pay(t, rec, { memberId: member.id, planId: plan.id }, key);

  assert.equal(countPayments(t), 1);
  assert.equal(a.payment.id, b.payment.id);
  assert.equal(again.payment.id, a.payment.id);
  assert.equal(again.replay, true);
  assert.equal((await memberState(t, rec, member.id)).expiresOn, addDays(today, 30)); // 30 días, no 60
  assert.equal(t.ctx.mailer.list({ kind: 'COMPROBANTE' }).length, 1);

  // otra clave = otro cobro legítimo
  await pay(t, rec, { memberId: member.id, planId: plan.id }, 'form-456');
  assert.equal(countPayments(t), 2);
  // la misma clave en otro gimnasio no colisiona
  const other = await registerOwner(t);
  await openShift(t, other);
  const op = await createPlan(t, other);
  const om = await createMember(t, other);
  await pay(t, other, { memberId: om.id, planId: op.id }, key);
  assert.equal(countPayments(t), 3);
});

test('HU-05 E07 socio sin correo o falla del servicio de correo: el cobro se guarda y se avisa sin bloquear', async () => {
  const { t, rec, plan, member, today } = await setup();

  // socio sin correo registrado
  t.ctx.db.prepare("UPDATE members SET email = '' WHERE id = ?").run(member.id);
  const noMail = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal(noMail.receipt.status, 'FALLIDO');
  assert.match(noMail.receipt.error ?? '', /correo/);
  assert.equal(noMail.payment.receiptStatus, 'FALLIDO');
  assert.equal(noMail.membership.expiresOn, addDays(today, 30));

  // el servicio de correo cae
  t.ctx.config.mailFail = true;
  const other = await createMember(t, rec, { email: 'otro@mail.com' });
  const down = await pay(t, rec, { memberId: other.id, planId: plan.id });
  assert.equal(down.receipt.status, 'FALLIDO');
  assert.equal(down.payment.status, 'ACTIVO');
  assert.equal(down.membership.status, 'VERDE');
  assert.equal(sqlOne<{ receipt_status: string }>(t, 'SELECT receipt_status FROM payments WHERE id = ?', down.payment.id).receipt_status, 'FALLIDO');
  assert.equal(countPayments(t), 2);
});

test('HU-05 E08 el semáforo pasa a Verde al instante y la vigencia cierra a las 23:59:59 hora local', async () => {
  const { t, rec, plan, member, today } = await setup();
  setMembershipExpiry(t, rec.gymId, member.id, addDays(today, -5));
  assert.equal((await memberState(t, rec, member.id)).status, 'ROJO');

  const res = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal(res.membership.status, 'VERDE');
  assert.equal((await memberState(t, rec, member.id)).status, 'VERDE');
  assert.equal(res.validUntil, `${addDays(today, 30)}T23:59:59-04:00`);

  // frontera de hora local: un socio que vence "hoy" sigue vigente (amarillo) hasta las 23:59 locales
  const edge = await createMember(t, rec);
  setMembershipExpiry(t, rec.gymId, edge.id, today);
  t.clock.set('2026-12-03T03:30:00.000Z'); // 23:30 del 2 de diciembre en Santo Domingo
  assert.equal((await memberState(t, rec, edge.id)).status, 'AMARILLO');
  t.clock.set('2026-12-03T04:30:00.000Z'); // 00:30 del 3 de diciembre
  const next = await memberState(t, rec, edge.id);
  assert.equal(next.status, 'ROJO');
  assert.equal(next.daysOverdue, 1);
});

test('HU-03 E02 editar el precio de un plan no cambia los pagos anteriores, solo los nuevos', async () => {
  const { t, owner, rec, plan, member } = await setup();
  const before = await pay(t, rec, { memberId: member.id, planId: plan.id });
  assert.equal(before.payment.amountCents, 150000);

  await t.http().put(`/api/plans/${plan.id}`).set(owner.auth).send({ name: 'Mensualidad General', durationDays: 30, priceDop: 1800 }).expect(200);

  const other = await createMember(t, rec);
  const after = await pay(t, rec, { memberId: other.id, planId: plan.id });
  assert.equal(after.payment.amountCents, 180000);
  assert.equal(after.payment.planName, 'Mensualidad General');

  const history = (await t.http().get('/api/payments').query({ memberId: member.id }).set(rec.auth).expect(200)).body.payments;
  assert.equal(history[0].amountCents, 150000); // recibo emitido: monto histórico
  assert.equal(history[0].planName, 'Mensualidad'); // y nombre histórico
});

test('HU-03 E03 desactivar un plan lo quita del selector pero conserva historial y membresías vigentes', async () => {
  const { t, owner, rec, plan, member, today } = await setup();
  await pay(t, rec, { memberId: member.id, planId: plan.id });

  await t.http().post(`/api/plans/${plan.id}/deactivate`).set(owner.auth).expect(200);

  // ya no aparece para recepción y no admite nuevos cobros
  assert.equal((await t.http().get('/api/plans').set(rec.auth).expect(200)).body.plans.length, 0);
  const blocked = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.id, planId: plan.id, method: 'EFECTIVO' }).expect(400);
  assert.ok(blocked.body.error.fields.planId);

  // el historial y la membresía vigente siguen intactos hasta su vencimiento
  const history = (await t.http().get('/api/payments').query({ memberId: member.id }).set(rec.auth).expect(200)).body.payments;
  assert.equal(history.length, 1);
  assert.equal(history[0].planName, 'Mensualidad');
  const state = await memberState(t, rec, member.id);
  assert.equal(state.status, 'VERDE');
  assert.equal(state.expiresOn, addDays(today, 30));
});

test('cobros: requieren turno abierto, un socio o plan de otro gimnasio no existe y se exige sesión', async () => {
  const { t, owner, plan, member } = await setup();
  const noShift = await registerReceptionist(t, owner); // sin iniciar turno
  const res = await t.http().post('/api/payments').set(noShift.auth).send({ memberId: member.id, planId: plan.id, method: 'EFECTIVO' }).expect(409);
  assert.equal(res.body.error.code, 'SHIFT_REQUIRED');

  const other = await registerOwner(t);
  await openShift(t, other);
  const op = await createPlan(t, other);
  const om = await createMember(t, other);
  await t.http().post('/api/payments').set(other.auth).send({ memberId: member.id, planId: op.id, method: 'EFECTIVO' }).expect(404);
  await t.http().post('/api/payments').set(other.auth).send({ memberId: om.id, planId: plan.id, method: 'EFECTIVO' }).expect(404);
  await t.http().post('/api/payments').send({}).expect(401);
  assert.equal(countPayments(t), 0);
});
