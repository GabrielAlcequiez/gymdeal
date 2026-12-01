/**
 * Matriz de permisos entre módulos (HU-02): escenarios que solo se pueden verificar
 * cuando existen planes, socios, pagos, check-in, reportes y turnos.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from './shared/time/clock.ts';
import {
  createMember,
  createPlan,
  createTestApp,
  openShift,
  pay,
  registerOwner,
  registerReceptionist,
} from './shared/testing/index.ts';

async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner, { name: 'Ana Recepción' });
  await openShift(t, rec);
  const plan = await createPlan(t, owner, { name: 'Mensual', durationDays: 30, priceDop: 1500 });
  const member = await createMember(t, rec, { fullName: 'Juan Pérez' });
  const payment = await pay(t, rec, { memberId: member.id, planId: plan.id });
  return { t, owner, rec, plan, member, payment, today: t.clock.today() };
}

const one = <T>(t: { ctx: { db: { prepare(s: string): { get(...p: unknown[]): unknown } } } }, sql: string, ...p: unknown[]) =>
  t.ctx.db.prepare(sql).get(...p) as T;

test('HU-02 E02 la recepción no puede editar/anular pagos, cambiar vencimientos, precios ni eliminar socios (403 y datos intactos)', async () => {
  const { t, rec, plan, member, payment, today } = await setup();
  const snapshot = () =>
    JSON.stringify([
      t.ctx.db.prepare('SELECT * FROM payments').all(),
      t.ctx.db.prepare('SELECT * FROM plans').all(),
      t.ctx.db.prepare('SELECT * FROM memberships').all(),
      t.ctx.db.prepare('SELECT * FROM members').all(),
      t.ctx.db.prepare('SELECT * FROM membership_events').all(),
    ]);
  const before = snapshot();

  // anular un pago
  await t.http().post(`/api/payments/${payment.payment.id}/void`).set(rec.auth).send({ reason: 'Intento no autorizado' }).expect(403);
  // modificar la fecha de vencimiento de un socio
  await t.http().post(`/api/memberships/${member.id}/adjustment`).set(rec.auth).send({ expiresOn: addDays(today, 90), reason: 'Intento no autorizado' }).expect(403);
  // cambiar el precio de un plan (editar, desactivar, crear)
  await t.http().put(`/api/plans/${plan.id}`).set(rec.auth).send({ name: 'Mensual', durationDays: 30, priceDop: 1 }).expect(403);
  await t.http().post(`/api/plans/${plan.id}/deactivate`).set(rec.auth).expect(403);
  await t.http().post('/api/plans').set(rec.auth).send({ name: 'Gratis', durationDays: 30, priceDop: 1 }).expect(403);
  // eliminar socios: no existe la operación; cualquier intento falla y el socio permanece
  for (const method of ['delete', 'put', 'patch'] as const) {
    const res = await t.http()[method](`/api/members/${member.id}`).set(rec.auth).send({});
    assert.ok(res.status >= 400, `${method} /members/:id no debe tener éxito (${res.status})`);
  }
  // el pago no tiene ruta de edición: PUT/PATCH/DELETE fallan
  for (const method of ['delete', 'put', 'patch'] as const) {
    const res = await t.http()[method](`/api/payments/${payment.payment.id}`).set(rec.auth).send({ amountCents: 1 });
    assert.ok(res.status >= 400);
  }
  assert.equal(snapshot(), before); // ni un dato cambió
});

test('HU-02 E07 la recepción puede registrar socios, cobrar y validar check-in sin bloqueos de permisos', async () => {
  const { t, rec, plan } = await setup();
  const member = await t.http().post('/api/members').set(rec.auth).send({
    fullName: 'Luis Gómez',
    document: '001-8888888-8',
    email: 'luis@mail.com',
    phone: '809-555-8888',
  }).expect(201);
  const paid = await t.http().post('/api/payments').set(rec.auth).send({ memberId: member.body.id, planId: plan.id, method: 'EFECTIVO' }).expect(201);
  assert.equal(paid.body.membership.status, 'VERDE');
  const checkin = await t.http().post('/api/checkin').set(rec.auth).send({ value: member.body.checkinCode }).expect(200);
  assert.equal(checkin.body.outcome, 'ALLOWED');
  // y consultar lo que necesita para operar
  await t.http().get('/api/members').set(rec.auth).expect(200);
  await t.http().get('/api/plans').set(rec.auth).expect(200);
  await t.http().get('/api/payments').set(rec.auth).expect(200);
  await t.http().get('/api/shifts/current').set(rec.auth).expect(200);
});

test('HU-02 E08 la recepción no accede a usuarios, dashboard, reporte de ingresos, planes ni diferencias de cierre (403)', async () => {
  const { t, rec, member } = await setup();
  const forbidden = [
    '/api/users',
    '/api/dashboard',
    '/api/dashboard/portfolio',
    '/api/reports/income',
    '/api/shifts',
    `/api/memberships/${member.id}/events`,
  ];
  for (const path of forbidden) {
    const res = await t.http().get(path).set(rec.auth).expect(403);
    assert.equal(res.body.error.code, 'FORBIDDEN', path);
  }
  await t.http().post('/api/users').set(rec.auth).send({ name: 'X', email: 'x@gym.com', temporaryPassword: 'Temporal123' }).expect(403);

  // la diferencia del cierre de turno nunca llega a la recepción
  const shift = (await t.http().get('/api/shifts/current').set(rec.auth).expect(200)).body.shift;
  const closed = await t.http().post(`/api/shifts/${shift.id}/close`).set(rec.auth).send({ declaredCash: 100 }).expect(200);
  const list = await t.http().get('/api/closings').set(rec.auth).expect(200);
  for (const body of [closed.body, list.body]) {
    const text = JSON.stringify(body);
    assert.equal(/expected|difference|status/.test(text), false, text);
  }
  // y sin sesión nada de esto es accesible
  for (const path of forbidden) await t.http().get(path).expect(401);
});

test('HU-02 E11 los cobros de un recepcionista desactivado siguen apareciendo con su nombre en historial y reporte', async () => {
  const { t, owner, rec, payment } = await setup();
  await t.http().post(`/api/users/${rec.userId}/deactivate`).set(owner.auth).expect(200);

  const history = (await t.http().get('/api/payments').set(owner.auth).expect(200)).body.payments;
  assert.equal(history[0].id, payment.payment.id);
  assert.equal(history[0].createdByName, 'Ana Recepción');

  const report = (await t.http().get('/api/reports/income').query({ userId: rec.userId }).set(owner.auth).expect(200)).body;
  assert.equal(report.payments.length, 1);
  assert.equal(report.payments[0].createdByName, 'Ana Recepción');
  assert.equal(report.totals.totalCents, 150000);

  // la cuenta se desactiva, no se elimina
  const user = one<{ active: number }>(t, 'SELECT active FROM users WHERE id = ?', rec.userId);
  assert.equal(user.active, 0);
  const staff = (await t.http().get('/api/users').set(owner.auth).expect(200)).body.users;
  assert.equal(staff.some((u: { id: number }) => u.id === rec.userId), true);
});
