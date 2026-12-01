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
import type { Account, MemberViewT, TestApp } from '../../shared/testing/index.ts';

async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  return { t, owner, rec, today: t.clock.today() };
}

const scan = (t: TestApp, who: Account, value: unknown) => t.http().post('/api/checkin').set(who.auth).send({ value });
const history = async (t: TestApp, who: Account, memberId: number) =>
  (await t.http().get('/api/checkins').query({ memberId }).set(who.auth).expect(200)).body.checkins as Array<{ status: string; createdAt: string; registeredBy: string }>;

async function memberWith(t: TestApp, who: Account, offsetDays: number | null, over: Parameters<typeof createMember>[2] = {}): Promise<MemberViewT> {
  const m = await createMember(t, who, over);
  if (offsetDays !== null) setMembershipExpiry(t, who.gymId, m.id, addDays(t.clock.today(), offsetDays));
  return m;
}

test('HU-09 E01 estado Verde: acceso en menos de 1 segundo con nombre, vencimiento y asistencia registrada', async () => {
  const { t, rec, today } = await setup();
  const m = await memberWith(t, rec, 20, { fullName: 'Ana Vigente', document: '001-5550000-1' });

  for (const value of ['001-5550000-1', '0015550000-1', m.checkinCode, ` ${m.checkinCode.toLowerCase()} `]) {
    t.clock.advanceMs(2 * 60_000); // fuera de la ventana anti-duplicado
    const t0 = performance.now();
    const res = await scan(t, rec, value).expect(200);
    assert.ok(performance.now() - t0 < 1000, 'respuesta en menos de 1 segundo');
    assert.equal(res.body.status, 'VERDE');
    assert.equal(res.body.outcome, 'ALLOWED');
    assert.equal(res.body.member.fullName, 'Ana Vigente');
    assert.equal(res.body.expiresOn, addDays(today, 20));
    assert.equal(res.body.alreadyRegistered, false);
  }
  const h = await history(t, rec, m.id);
  assert.equal(h.length, 4);
  assert.equal(h[0].registeredBy, rec.name);
  assert.equal(h[0].status, 'VERDE');
  assert.equal(h[0].createdAt, t.clock.now().toISOString()); // fecha y hora exactas
});

test('HU-09 E02 estado Amarillo (1 a 3 días): avisa cuántos días faltan, permite el acceso y lo registra', async () => {
  const { t, rec } = await setup();
  for (const [days, text] of [[3, 'Membresía vence en 3 días'], [2, 'Membresía vence en 2 días'], [1, 'Membresía vence en 1 día']] as const) {
    const m = await memberWith(t, rec, days);
    const res = await scan(t, rec, m.checkinCode).expect(200);
    assert.equal(res.body.status, 'AMARILLO');
    assert.equal(res.body.outcome, 'ALLOWED');
    assert.equal(res.body.message, text);
    assert.equal(res.body.daysLeft, days);
    assert.equal((await history(t, rec, m.id)).length, 1);
  }
  // 4 días todavía es Verde
  const four = await memberWith(t, rec, 4);
  assert.equal((await scan(t, rec, four.checkinCode).expect(200)).body.status, 'VERDE');
});

test('HU-09 E03 Amarillo el día exacto del vencimiento: "vence hoy", último acceso vigente', async () => {
  const { t, rec } = await setup();
  const m = await memberWith(t, rec, 0);
  const res = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(res.body.status, 'AMARILLO');
  assert.equal(res.body.outcome, 'ALLOWED');
  assert.equal(res.body.message, 'Membresía vence hoy');
  assert.equal(res.body.daysLeft, 0);
  assert.equal((await history(t, rec, m.id)).length, 1);
});

test('HU-09 E04 estado Rojo (vencida): muestra los días de atraso, bloquea y ofrece cobrar', async () => {
  const { t, rec } = await setup();
  const m = await memberWith(t, rec, -5);
  const res = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(res.body.status, 'ROJO');
  assert.equal(res.body.outcome, 'DENIED');
  assert.match(res.body.message, /5 días de atraso/);
  assert.equal(res.body.daysOverdue, 5);
  assert.equal(res.body.canPay, true);
  assert.equal(res.body.checkedInAt, null);
  assert.equal((await history(t, rec, m.id)).length, 0); // no se registra acceso válido
});

test('HU-09 E05 Rojo para un socio registrado sin pagos previos: "Sin membresía activa"', async () => {
  const { t, rec } = await setup();
  const m = await memberWith(t, rec, null);
  const res = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(res.body.status, 'ROJO');
  assert.equal(res.body.outcome, 'DENIED');
  assert.equal(res.body.message, 'Sin membresía activa');
  assert.equal(res.body.canPay, true);
  assert.equal((await history(t, rec, m.id)).length, 0);
});

test('HU-09 E06 código o documento inexistente: "Socio no encontrado" (también si es de otro gimnasio)', async () => {
  const { t, rec, owner } = await setup();
  const other = await registerOwner(t);
  const foreign = await createMember(t, other, { document: '001-7770000-7' });

  for (const value of ['ZZZZZZ', '999-0000000-0', foreign.checkinCode, foreign.document]) {
    const res = await scan(t, rec, value).expect(404);
    assert.equal(res.body.error.code, 'MEMBER_NOT_FOUND');
    assert.equal(res.body.error.message, 'Socio no encontrado');
  }
  assert.equal(JSON.stringify((await scan(t, owner, foreign.checkinCode).expect(404)).body).includes(foreign.fullName), false);
});

test('HU-09 E07 entrada vacía o solo espacios: no consulta nada y pide un documento o código válido', async () => {
  const { t, rec } = await setup();
  for (const value of ['', '   ', undefined, null, 42]) {
    const res = await scan(t, rec, value).expect(400);
    assert.equal(res.body.error.code, 'VALIDATION');
    assert.match(res.body.error.fields.value, /documento o código válido/);
  }
  await t.http().post('/api/checkin').send({ value: 'x' }).expect(401);
});

test('HU-09 E08 lecturas seguidas del mismo socio no duplican la asistencia', async () => {
  const { t, rec } = await setup();
  const m = await memberWith(t, rec, 10);
  const first = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(first.body.alreadyRegistered, false);

  t.clock.advanceMs(20_000);
  const second = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(second.body.alreadyRegistered, true);
  assert.equal(second.body.status, 'VERDE'); // sigue mostrando el semáforo vigente
  assert.equal(second.body.message, 'Asistencia ya registrada hace unos instantes');
  assert.equal((await history(t, rec, m.id)).length, 1);

  t.clock.advanceMs(45_000); // ya pasó más de 1 minuto desde la primera
  const third = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(third.body.alreadyRegistered, false);
  assert.equal((await history(t, rec, m.id)).length, 2);
});

test('check-in: tras cobrar, un socio en Rojo pasa a Verde y puede ingresar', async () => {
  const { t, owner, rec } = await setup();
  await openShift(t, rec);
  const plan = await createPlan(t, owner, { durationDays: 30 });
  const m = await memberWith(t, rec, null);
  assert.equal((await scan(t, rec, m.checkinCode).expect(200)).body.outcome, 'DENIED');
  await pay(t, rec, { memberId: m.id, planId: plan.id });
  const res = await scan(t, rec, m.checkinCode).expect(200);
  assert.equal(res.body.status, 'VERDE');
  assert.equal(res.body.outcome, 'ALLOWED');
});

test('check-in: el historial de un socio de otro gimnasio no existe', async () => {
  const { t, owner } = await setup();
  const other = await registerOwner(t);
  const m = await createMember(t, other);
  await t.http().get('/api/checkins').query({ memberId: m.id }).set(owner.auth).expect(404);
});
