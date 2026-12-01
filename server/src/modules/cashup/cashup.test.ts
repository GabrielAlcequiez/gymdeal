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

async function setup() {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const ana = await registerReceptionist(t, owner, { name: 'Ana Recepción' });
  const shift = await openShift(t, ana);
  const plan5000 = await createPlan(t, owner, { name: 'Anual', durationDays: 365, priceDop: 5000 });
  const plan3000 = await createPlan(t, owner, { name: 'Trimestral', durationDays: 90, priceDop: 3000 });
  const plan2000 = await createPlan(t, owner, { name: 'Bimestral', durationDays: 60, priceDop: 2000 });
  const members = [] as Awaited<ReturnType<typeof createMember>>[];
  for (let i = 0; i < 4; i++) members.push(await createMember(t, ana, { fullName: `Socio ${i + 1}` }));
  return { t, owner, ana, shift, plan5000, plan3000, plan2000, members };
}

const close = (t: TestApp, who: Account, shiftId: number, body: object) =>
  t.http().post(`/api/shifts/${shiftId}/close`).set(who.auth).send(body);
const closings = async (t: TestApp, who: Account) =>
  (await t.http().get('/api/closings').set(who.auth).expect(200)).body.closings as Array<Record<string, unknown>>;

test('HU-08 E01 cierre cuadrado: diferencia $0, estado Cuadrado y se bloquean nuevos movimientos del turno', async () => {
  const { t, owner, ana, shift, plan5000, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: plan5000.id, method: 'EFECTIVO' });

  const res = await close(t, owner, shift.id, { declaredCash: 5000 }).expect(200);
  assert.equal(res.body.expectedCents, 500000);
  assert.equal(res.body.declaredCents, 500000);
  assert.equal(res.body.differenceCents, 0);
  assert.equal(res.body.status, 'CUADRADO');

  // el turno quedó cerrado: ya no se puede cobrar en él
  const blocked = await t.http().post('/api/payments').set(ana.auth).send({ memberId: members[1].id, planId: plan5000.id, method: 'EFECTIVO' }).expect(409);
  assert.equal(blocked.body.error.code, 'SHIFT_REQUIRED');
  const current = await t.http().get('/api/shifts/current').set(ana.auth).expect(200);
  assert.equal(current.body.shift, null);
});

test('HU-08 E02 faltante de efectivo: diferencia negativa, nota guardada y alerta solo para el dueño', async () => {
  const { t, owner, ana, shift, plan5000, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: plan5000.id, method: 'EFECTIVO' });

  const mine = await close(t, ana, shift.id, { declaredCash: 4850, note: 'Se dio un vuelto de más' }).expect(200);
  // quien cierra (recepción) no ve lo esperado ni la diferencia
  assert.deepEqual(Object.keys(mine.body).sort(), ['closedAt', 'declaredCents', 'openedAt', 'shiftId']);
  assert.equal(mine.body.declaredCents, 485000);

  const [c] = await closings(t, owner);
  assert.equal(c.differenceCents, -15000);
  assert.equal(c.status, 'FALTANTE');
  assert.equal(c.expectedCents, 500000);
  assert.equal(c.note, 'Se dio un vuelto de más');
  assert.equal(c.userName, 'Ana Recepción');
});

test('HU-08 E03 sobrante de efectivo: diferencia positiva visible solo para el dueño', async () => {
  const { t, owner, ana, shift, plan5000, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: plan5000.id, method: 'EFECTIVO' });
  await close(t, ana, shift.id, { declaredCash: 5200 }).expect(200);

  const [c] = await closings(t, owner);
  assert.equal(c.differenceCents, 20000);
  assert.equal(c.status, 'SOBRANTE');
  assert.equal(c.note, null);
});

test('HU-08 E04 turno sin cobros en efectivo: se puede cerrar declarando $0', async () => {
  const { t, owner, ana, shift } = await setup();
  const res = await close(t, ana, shift.id, { declaredCash: 0 }).expect(200);
  assert.equal(res.body.declaredCents, 0);
  const [c] = await closings(t, owner);
  assert.equal(c.expectedCents, 0);
  assert.equal(c.differenceCents, 0);
  assert.equal(c.status, 'CUADRADO');
  // también acepta "0" y "0.00" como texto
  const second = await openShift(t, ana);
  await close(t, ana, second.id, { declaredCash: '0.00' }).expect(200);
});

test('HU-08 E05 el efectivo esperado ignora transferencias y pagos anulados', async () => {
  const { t, owner, ana, shift, plan3000, plan2000, members } = await setup();
  await pay(t, ana, { memberId: members[0].id, planId: plan3000.id, method: 'EFECTIVO' });
  await pay(t, ana, { memberId: members[1].id, planId: plan2000.id, method: 'TRANSFERENCIA' });
  const voided = await pay(t, ana, { memberId: members[2].id, planId: plan2000.id, method: 'EFECTIVO' });
  await t.http().post(`/api/payments/${voided.payment.id}/void`).set(owner.auth).send({ reason: 'Duplicado por error de digitación' }).expect(200);

  await close(t, ana, shift.id, { declaredCash: 3000 }).expect(200);
  const [c] = await closings(t, owner);
  assert.equal(c.expectedCents, 300000); // solo los RD$3,000 en efectivo válidos
  assert.equal(c.differenceCents, 0);
  assert.equal(c.status, 'CUADRADO');
});

test('HU-08 E06 la recepción solo ve fecha, hora y monto declarado de sus cierres, sin lo calculado ni la diferencia', async () => {
  const { t, owner, ana, shift, plan5000, members } = await setup();
  const other = await registerReceptionist(t, owner, { name: 'Otra Recepción' });
  await pay(t, ana, { memberId: members[0].id, planId: plan5000.id, method: 'EFECTIVO' });
  await close(t, ana, shift.id, { declaredCash: 4900, note: 'nota interna' }).expect(200);
  const otherShift = await openShift(t, other);
  await close(t, other, otherShift.id, { declaredCash: 10 }).expect(200);

  const mine = await closings(t, ana);
  assert.equal(mine.length, 1); // solo los suyos
  assert.deepEqual(Object.keys(mine[0]).sort(), ['closedAt', 'declaredCents', 'openedAt', 'shiftId']);
  assert.equal(mine[0].declaredCents, 490000);
  assert.equal(JSON.stringify(mine).includes('expected'), false);
  assert.equal(JSON.stringify(mine).includes('difference'), false);

  assert.equal((await closings(t, owner)).length, 2);
  await t.http().get('/api/closings').expect(401);
});

test('HU-08 E07 monto vacío o negativo: no cierra y pide un monto mayor o igual a cero', async () => {
  const { t, ana, shift } = await setup();
  for (const declaredCash of [undefined, '', '   ', -100, '-100', 'abc', '10.999', null]) {
    const res = await close(t, ana, shift.id, { declaredCash }).expect(400);
    assert.ok(res.body.error.fields.declaredCash, JSON.stringify(declaredCash));
  }
  const long = await close(t, ana, shift.id, { declaredCash: 10, note: 'x'.repeat(501) }).expect(400);
  assert.ok(long.body.error.fields.note);
  // el turno sigue abierto
  assert.ok((await t.http().get('/api/shifts/current').set(ana.auth).expect(200)).body.shift);
});

test('HU-08 E08 no se puede cerrar dos veces el mismo turno', async () => {
  const { t, owner, ana, shift } = await setup();
  await close(t, ana, shift.id, { declaredCash: 0 }).expect(200);
  const again = await close(t, ana, shift.id, { declaredCash: 999 }).expect(409);
  assert.equal(again.body.error.code, 'SHIFT_ALREADY_CLOSED');
  assert.match(again.body.error.message, /ya se encuentra cerrado/);
  await close(t, owner, shift.id, { declaredCash: 999 }).expect(409);
  const [c] = await closings(t, owner);
  assert.equal(c.declaredCents, 0); // el cierre original no se sobrescribió
});

test('cierre de turno: la recepción no cierra el turno de otro ni de otro gimnasio', async () => {
  const { t, owner, ana, shift } = await setup();
  const luis = await registerReceptionist(t, owner, { name: 'Luis' });
  await openShift(t, luis);
  await close(t, luis, shift.id, { declaredCash: 0 }).expect(403);

  const foreign = await registerOwner(t);
  await close(t, foreign, shift.id, { declaredCash: 0 }).expect(404);
  await close(t, ana, 99999, { declaredCash: 0 }).expect(404);
  await close(t, ana, shift.id, { declaredCash: 0 }).expect(200);
});
