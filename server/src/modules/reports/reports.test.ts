import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createMember,
  createPlan,
  createTestApp,
  openShift,
  pay,
  registerOwner,
  registerReceptionist,
} from '../../shared/testing/index.ts';
import type { Account, TestApp } from '../../shared/testing/index.ts';

interface Report {
  filters: Record<string, unknown>;
  payments: Array<{ id: number; amountCents: number; method: string; createdByName: string; shiftId: number; memberName: string }>;
  totals: { cashCents: number; transferCents: number; totalCents: number; count: number };
}

const report = async (t: TestApp, who: Account, query: Record<string, string | number> = {}) =>
  (await t.http().get('/api/reports/income').query(query).set(who.auth).expect(200)).body as Report;

/**
 * Gimnasio con dos recepcionistas con turno abierto, un plan de RD$1,500 y otro de RD$800,
 * y 6 socios para repartir los cobros.
 */
async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const ana = await registerReceptionist(t, owner, { name: 'Ana Recepción' });
  const luis = await registerReceptionist(t, owner, { name: 'Luis Recepción' });
  const anaShift = await openShift(t, ana);
  const luisShift = await openShift(t, luis);
  const big = await createPlan(t, owner, { name: 'Mensual', durationDays: 30, priceDop: 1500 });
  const small = await createPlan(t, owner, { name: 'Quincena', durationDays: 15, priceDop: 800 });
  const members = [] as Awaited<ReturnType<typeof createMember>>[];
  for (let i = 0; i < 6; i++) members.push(await createMember(t, ana, { fullName: `Socio ${i + 1}` }));
  return { t, owner, ana, luis, anaShift, luisShift, big, small, members };
}

test('HU-07 E01 auditoría de turno: hoy + un recepcionista muestra sus cobros y totales por método', async () => {
  const { t, owner, ana, luis, big, small, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id, method: 'EFECTIVO' });
  await pay(t, ana, { memberId: members[1].id, planId: small.id, method: 'TRANSFERENCIA', reference: 'BHD 123' });
  await pay(t, luis, { memberId: members[2].id, planId: small.id, method: 'EFECTIVO' });

  const r = await report(t, owner, { from: t.clock.today(), to: t.clock.today(), userId: ana.userId });
  assert.equal(r.payments.length, 2);
  assert.ok(r.payments.every((p) => p.createdByName === 'Ana Recepción'));
  assert.deepEqual(r.totals, { cashCents: 150000, transferCents: 80000, totalCents: 230000, count: 2 });
  // sin filtros = hoy, todos los empleados
  const all = await report(t, owner);
  assert.equal(all.totals.totalCents, 310000);
  assert.equal(all.filters.from, t.clock.today());
});

test('HU-07 E02 filtrar ingresos por rango de fechas (límites inclusivos en hora local)', async () => {
  const { t, owner, ana, big, small, members } = await setup();
  t.clock.set('2026-11-30T15:00:00.000Z'); // 30 nov 11:00
  await pay(t, ana, { memberId: members[0].id, planId: big.id });
  t.clock.set('2026-12-02T03:59:00.000Z'); // 1 dic 23:59 (aún es 1 de diciembre en RD)
  await pay(t, ana, { memberId: members[1].id, planId: small.id });
  t.clock.set('2026-12-02T04:01:00.000Z'); // 2 dic 00:01
  await pay(t, ana, { memberId: members[2].id, planId: small.id });
  t.clock.set('2026-12-04T15:00:00.000Z'); // 4 dic
  await pay(t, ana, { memberId: members[3].id, planId: big.id });

  const dec1to2 = await report(t, owner, { from: '2026-12-01', to: '2026-12-02' });
  assert.deepEqual(dec1to2.payments.map((p) => p.memberName).sort(), ['Socio 2', 'Socio 3']);
  assert.equal(dec1to2.totals.totalCents, 160000);

  assert.equal((await report(t, owner, { from: '2026-12-01', to: '2026-12-01' })).totals.count, 1);
  assert.equal((await report(t, owner, { from: '2026-12-02', to: '2026-12-02' })).totals.count, 1);
  assert.equal((await report(t, owner, { from: '2026-11-30', to: '2026-12-31' })).totals.count, 4);
  assert.equal((await report(t, owner, { from: '2026-12-02' })).totals.count, 1); // solo "desde" = ese día
  const bad = await t.http().get('/api/reports/income').query({ from: '2026-12-05', to: '2026-12-01' }).set(owner.auth).expect(400);
  assert.ok(bad.body.error.fields.to);
  await t.http().get('/api/reports/income').query({ from: '05/12/2026' }).set(owner.auth).expect(400);
});

test('HU-07 E03 filtrar por método de pago', async () => {
  const { t, owner, ana, big, small, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id, method: 'EFECTIVO' });
  await pay(t, ana, { memberId: members[1].id, planId: small.id, method: 'TRANSFERENCIA' });
  await pay(t, ana, { memberId: members[2].id, planId: small.id, method: 'TRANSFERENCIA' });

  const tr = await report(t, owner, { method: 'TRANSFERENCIA' });
  assert.ok(tr.payments.every((p) => p.method === 'TRANSFERENCIA'));
  assert.deepEqual(tr.totals, { cashCents: 0, transferCents: 160000, totalCents: 160000, count: 2 });
  const cash = await report(t, owner, { method: 'EFECTIVO' });
  assert.deepEqual(cash.totals, { cashCents: 150000, transferCents: 0, totalCents: 150000, count: 1 });
  await t.http().get('/api/reports/income').query({ method: 'TARJETA' }).set(owner.auth).expect(400);
});

test('HU-07 E04 consultar ingresos por turno', async () => {
  const { t, owner, ana, luis, anaShift, luisShift, big, small, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id });
  await pay(t, luis, { memberId: members[1].id, planId: small.id });

  // Ana cierra su turno (por SQL: el cierre formal llega con HU-08) y abre otro más tarde
  t.ctx.db.prepare('UPDATE shifts SET closed_at = ? WHERE id = ?').run(t.clock.now().toISOString(), anaShift.id);
  t.clock.advanceMs(3600_000);
  const anaSecond = await openShift(t, ana);
  await pay(t, ana, { memberId: members[2].id, planId: small.id });

  const first = await report(t, owner, { shiftId: anaShift.id });
  assert.deepEqual(first.payments.map((p) => p.shiftId), [anaShift.id]);
  assert.equal(first.totals.totalCents, 150000);
  const second = await report(t, owner, { shiftId: anaSecond.id });
  assert.equal(second.totals.totalCents, 80000);
  assert.equal((await report(t, owner, { shiftId: luisShift.id })).totals.totalCents, 80000);

  // la lista de turnos para elegir en el filtro
  const shifts = (await t.http().get('/api/shifts').set(owner.auth).expect(200)).body.shifts as Array<{ id: number; userName: string }>;
  assert.deepEqual(shifts.map((s) => s.id).sort(), [anaShift.id, anaSecond.id, luisShift.id].sort());
  await t.http().get('/api/shifts').set(ana.auth).expect(403);
});

test('HU-07 E05 consultar ingresos de un empleado', async () => {
  const { t, owner, ana, luis, big, small, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id });
  await pay(t, luis, { memberId: members[1].id, planId: small.id });
  await pay(t, luis, { memberId: members[2].id, planId: small.id });

  const l = await report(t, owner, { userId: luis.userId });
  assert.equal(l.payments.length, 2);
  assert.ok(l.payments.every((p) => p.createdByName === 'Luis Recepción'));
  assert.equal(l.totals.totalCents, 160000);
  assert.equal((await report(t, owner, { userId: ana.userId })).totals.totalCents, 150000);
  // un empleado desactivado sigue apareciendo en lo que cobró (historial)
  await t.http().post(`/api/users/${luis.userId}/deactivate`).set(owner.auth).expect(200);
  assert.equal((await report(t, owner, { userId: luis.userId })).totals.totalCents, 160000);
});

test('HU-07 E06 período sin pagos: lista vacía y total RD$0', async () => {
  const { t, owner, ana, big, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id });
  const r = await report(t, owner, { from: '2026-01-01', to: '2026-01-31' });
  assert.deepEqual(r.payments, []);
  assert.deepEqual(r.totals, { cashCents: 0, transferCents: 0, totalCents: 0, count: 0 });
});

test('HU-07 E07 los pagos anulados no se suman al total del reporte', async () => {
  const { t, owner, ana, big, small, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id, method: 'EFECTIVO' });
  const keep = await pay(t, ana, { memberId: members[1].id, planId: small.id, method: 'TRANSFERENCIA' });
  const dup = await pay(t, ana, { memberId: members[2].id, planId: big.id, method: 'EFECTIVO' });
  assert.equal((await report(t, owner)).totals.totalCents, 380000);

  await t.http().post(`/api/payments/${dup.payment.id}/void`).set(owner.auth).send({ reason: 'Duplicado por error de digitación' }).expect(200);
  const r = await report(t, owner);
  assert.equal(r.totals.totalCents, 230000);
  assert.equal(r.totals.cashCents, 150000);
  assert.equal(r.payments.some((p) => p.id === dup.payment.id), false);
  assert.equal(r.payments.some((p) => p.id === keep.payment.id), true);
});

test('HU-07 E08 el total general es la suma de los subtotales de efectivo y transferencia', async () => {
  const { t, owner, ana, luis, big, small, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id, method: 'EFECTIVO' });
  await pay(t, ana, { memberId: members[1].id, planId: small.id, method: 'EFECTIVO' });
  await pay(t, luis, { memberId: members[2].id, planId: big.id, method: 'TRANSFERENCIA' });
  await pay(t, luis, { memberId: members[3].id, planId: small.id, method: 'TRANSFERENCIA' });

  const r = await report(t, owner);
  assert.equal(r.totals.cashCents, 230000);
  assert.equal(r.totals.transferCents, 230000);
  assert.equal(r.totals.totalCents, r.totals.cashCents + r.totals.transferCents);
  assert.equal(r.totals.totalCents, r.payments.reduce((s, p) => s + p.amountCents, 0));
});

test('reportes: solo el dueño; no mezclan gimnasios ni se pueden leer sin sesión', async () => {
  const { t, owner, ana, big, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: big.id });
  await t.http().get('/api/reports/income').set(ana.auth).expect(403);
  await t.http().get('/api/reports/income').expect(401);

  const other = await registerOwner(t);
  assert.deepEqual((await report(t, other)).totals, { cashCents: 0, transferCents: 0, totalCents: 0, count: 0 });
  assert.equal((await report(t, owner)).totals.count, 1);
  // filtrar con ids de otro gimnasio no devuelve nada ajeno
  assert.equal((await report(t, other, { userId: ana.userId })).payments.length, 0);
});
