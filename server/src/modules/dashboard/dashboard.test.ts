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

interface Cards {
  activeMembers: number;
  overdueMembers: number;
  monthSalesCents: number;
  todayCheckins: number;
  totalMembers: number;
}
interface Row {
  id: number;
  fullName: string;
  phone: string;
  planName: string | null;
  expiresOn: string | null;
  status: string;
  daysLeft: number | null;
  daysOverdue: number | null;
}

const cards = async (t: TestApp, who: Account) => (await t.http().get('/api/dashboard').set(who.auth).expect(200)).body.cards as Cards;
const portfolio = async (t: TestApp, who: Account, query: Record<string, string> = {}) =>
  (await t.http().get('/api/dashboard/portfolio').query(query).set(who.auth).expect(200)).body.members as Row[];

async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  await openShift(t, rec);
  const plan = await createPlan(t, owner, { name: 'Mensual', durationDays: 30, priceDop: 1500 });
  return { t, owner, rec, plan, today: t.clock.today() };
}

/** 4 socios: verde (+20), amarillo (+2), rojo (-5) y uno sin membresía. */
async function memberMix(t: TestApp, rec: Account, today: string) {
  const verde = await createMember(t, rec, { fullName: 'Ana Verde', phone: '809-111-1111' });
  const amarillo = await createMember(t, rec, { fullName: 'Beto Amarillo', phone: '809-222-2222' });
  const rojo = await createMember(t, rec, { fullName: 'Carla Roja', phone: '809-333-3333' });
  const nuevo = await createMember(t, rec, { fullName: 'Dani Nuevo', phone: '809-444-4444' });
  setMembershipExpiry(t, rec.gymId, verde.id, addDays(today, 20));
  setMembershipExpiry(t, rec.gymId, amarillo.id, addDays(today, 2));
  setMembershipExpiry(t, rec.gymId, rojo.id, addDays(today, -5));
  return { verde, amarillo, rojo, nuevo };
}

test('HU-10 E01 las 4 tarjetas KPI: socios activos, morosos, ventas del mes y check-ins del día', async () => {
  const { t, owner, rec, plan, today } = await setup();
  const m = await memberMix(t, rec, today);
  await pay(t, rec, { memberId: m.nuevo.id, planId: plan.id }); // el nuevo paga: pasa a Verde
  await t.http().post('/api/checkin').set(rec.auth).send({ value: m.verde.checkinCode }).expect(200);

  const c = await cards(t, owner);
  assert.equal(c.activeMembers, 3); // verde + amarillo + nuevo (ya pagó)
  assert.equal(c.overdueMembers, 1); // carla
  assert.equal(c.monthSalesCents, 150000);
  assert.equal(c.todayCheckins, 1);
  assert.equal(c.totalMembers, 4);
});

test('HU-10 E02 listado de cartera filtrable por estado o búsqueda, con teléfono, plan y días', async () => {
  const { t, owner, rec, plan, today } = await setup();
  const m = await memberMix(t, rec, today);
  await pay(t, rec, { memberId: m.nuevo.id, planId: plan.id });

  const all = await portfolio(t, owner);
  assert.equal(all.length, 4);
  const verde = (await portfolio(t, owner, { status: 'VERDE' })).map((r) => r.fullName).sort();
  assert.deepEqual(verde, ['Ana Verde', 'Dani Nuevo']);
  const amarillo = await portfolio(t, owner, { status: 'AMARILLO' });
  assert.equal(amarillo.length, 1);
  assert.equal(amarillo[0].phone, '809-222-2222');
  assert.equal(amarillo[0].daysLeft, 2);
  assert.equal(amarillo[0].expiresOn, addDays(today, 2));
  const rojo = (await portfolio(t, owner, { status: 'ROJO' }))[0];
  assert.equal(rojo.fullName, 'Carla Roja');
  assert.equal(rojo.daysOverdue, 5);
  assert.equal((await portfolio(t, owner, { q: 'beto' }))[0].fullName, 'Beto Amarillo');
  assert.equal((await portfolio(t, owner, { q: m.verde.document }))[0].fullName, 'Ana Verde');
  const dani = await portfolio(t, owner, { q: 'dani' });
  assert.equal(dani[0].planName, 'Mensual');
  await t.http().get('/api/dashboard/portfolio').query({ status: 'AZUL' }).set(owner.auth).expect(400);
});

test('HU-10 E03 Ventas del Mes suma solo pagos válidos del mes calendario actual', async () => {
  const { t, owner, rec, plan } = await setup();
  const [a, b, c, d] = [await createMember(t, rec), await createMember(t, rec), await createMember(t, rec), await createMember(t, rec)];

  t.clock.set('2026-11-30T15:00:00.000Z'); // mes anterior
  await pay(t, rec, { memberId: a.id, planId: plan.id });
  t.clock.set('2026-12-01T04:30:00.000Z'); // 00:30 del 1 de diciembre en RD: ya es el mes actual
  await pay(t, rec, { memberId: b.id, planId: plan.id });
  t.clock.set('2026-12-02T14:00:00.000Z');
  await pay(t, rec, { memberId: c.id, planId: plan.id });
  const toVoid = await pay(t, rec, { memberId: d.id, planId: plan.id });

  assert.equal((await cards(t, owner)).monthSalesCents, 450000); // b + c + d
  await t.http().post(`/api/payments/${toVoid.payment.id}/void`).set(owner.auth).send({ reason: 'Duplicado por error de digitación' }).expect(200);
  assert.equal((await cards(t, owner)).monthSalesCents, 300000); // anulado fuera; noviembre fuera

  t.clock.set('2027-01-02T14:00:00.000Z'); // el mes siguiente reinicia
  assert.equal((await cards(t, owner)).monthSalesCents, 0);
});

test('HU-10 E04 Check-ins del Día cuenta solo accesos permitidos y se reinicia a las 00:00 locales', async () => {
  const { t, owner, rec, today } = await setup();
  const m = await memberMix(t, rec, today);
  const scan = (value: string) => t.http().post('/api/checkin').set(rec.auth).send({ value });

  await scan(m.verde.checkinCode).expect(200);
  await scan(m.amarillo.checkinCode).expect(200);
  assert.equal((await scan(m.rojo.checkinCode).expect(200)).body.outcome, 'DENIED');
  await scan(m.nuevo.checkinCode).expect(200); // sin membresía: denegado
  await scan('NOEXISTE').expect(404);
  assert.equal((await cards(t, owner)).todayCheckins, 2); // solo Verde y Amarillo

  t.clock.set('2026-12-03T03:59:00.000Z'); // 23:59 del mismo día local
  assert.equal((await cards(t, owner)).todayCheckins, 2);
  t.clock.set('2026-12-03T04:01:00.000Z'); // 00:01 del día siguiente
  assert.equal((await cards(t, owner)).todayCheckins, 0);
});

test('HU-10 E05 la tarjeta de morosos corresponde al listado en Rojo, de mayor a menor atraso', async () => {
  const { t, owner, rec, today } = await setup();
  const m = await memberMix(t, rec, today); // rojo = 5 días
  const older = await createMember(t, rec, { fullName: 'Zoe Atrasada' });
  const mid = await createMember(t, rec, { fullName: 'Mario Medio' });
  setMembershipExpiry(t, rec.gymId, older.id, addDays(today, -40));
  setMembershipExpiry(t, rec.gymId, mid.id, addDays(today, -12));

  const rojos = await portfolio(t, owner, { status: 'ROJO' });
  assert.deepEqual(rojos.map((r) => r.fullName), ['Zoe Atrasada', 'Mario Medio', 'Carla Roja', 'Dani Nuevo']);
  assert.deepEqual(rojos.map((r) => r.daysOverdue), [40, 12, 5, null]); // sin membresía va al final
  assert.equal((await cards(t, owner)).overdueMembers, rojos.length);
  assert.ok(m.rojo.id);
});

test('HU-10 E06 gimnasio recién registrado: todo en cero y listado vacío, sin errores', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  assert.deepEqual(await cards(t, owner), { activeMembers: 0, overdueMembers: 0, monthSalesCents: 0, todayCheckins: 0, totalMembers: 0 });
  assert.deepEqual(await portfolio(t, owner), []);
});

test('dashboard: datos de las gráficas (semáforo y ventas de los últimos 7 días, hora local, sin anulados)', async () => {
  const { t, owner, rec, plan, today } = await setup();
  const m = await memberMix(t, rec, today);
  const overview = async () => (await t.http().get('/api/dashboard').set(owner.auth).expect(200)).body.charts;

  const first = await overview();
  assert.deepEqual(first.statusCounts, { VERDE: 1, AMARILLO: 1, ROJO: 2 });
  assert.equal(first.salesByDay.length, 7);
  assert.equal(first.salesByDay.at(-1).date, today); // el último día es hoy
  assert.equal(first.salesByDay[0].date, addDays(today, -6));
  assert.ok(first.salesByDay.every((d: { cents: number }) => d.cents === 0));

  t.clock.set('2026-11-30T15:00:00.000Z'); // hace 2 días
  const old = await pay(t, rec, { memberId: m.nuevo.id, planId: plan.id });
  t.clock.set('2026-12-02T03:30:00.000Z'); // 23:30 del 1 de diciembre en RD: cuenta como el 1, no el 2
  await pay(t, rec, { memberId: m.rojo.id, planId: plan.id });
  t.clock.set('2026-12-02T14:00:00.000Z');
  const voided = await pay(t, rec, { memberId: m.amarillo.id, planId: plan.id });
  await t.http().post(`/api/payments/${voided.payment.id}/void`).set(owner.auth).send({ reason: 'Duplicado por error de digitación' }).expect(200);
  assert.ok(old.payment.id);

  const charts = await overview();
  const byDate = Object.fromEntries(charts.salesByDay.map((d: { date: string; cents: number }) => [d.date, d.cents]));
  assert.equal(byDate['2026-11-30'], 150000);
  assert.equal(byDate['2026-12-01'], 150000);
  assert.equal(byDate['2026-12-02'], 0); // el pago anulado no suma
  assert.deepEqual(charts.statusCounts, { VERDE: 3, AMARILLO: 1, ROJO: 0 });
});

test('dashboard: solo el dueño y solo datos de su gimnasio', async () => {
  const { t, owner, rec, today } = await setup();
  await memberMix(t, rec, today);
  await t.http().get('/api/dashboard').set(rec.auth).expect(403);
  await t.http().get('/api/dashboard/portfolio').set(rec.auth).expect(403);
  await t.http().get('/api/dashboard').expect(401);

  const other = await registerOwner(t);
  assert.equal((await cards(t, other)).totalMembers, 0);
  assert.deepEqual(await portfolio(t, other), []);
  assert.equal((await cards(t, owner)).totalMembers, 4);
});
