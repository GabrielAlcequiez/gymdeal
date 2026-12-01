import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlan, createTestApp, registerOwner, registerReceptionist } from '../../shared/testing/index.ts';
import type { PlanView } from '../../shared/testing/index.ts';

const plansOf = async (t: ReturnType<typeof createTestApp>, who: { auth: Record<string, string> }) =>
  (await t.http().get('/api/plans').set(who.auth).expect(200)).body.plans as PlanView[];

test('HU-03 E01 creación de plan exitosa: queda disponible de inmediato para recepción', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  const res = await t
    .http()
    .post('/api/plans')
    .set(owner.auth)
    .send({ name: 'Mensualidad General', durationDays: 30, priceDop: 1500 })
    .expect(201);
  assert.equal(res.body.name, 'Mensualidad General');
  assert.equal(res.body.durationDays, 30);
  assert.equal(res.body.priceCents, 150000);
  assert.equal(res.body.active, true);
  const visible = await plansOf(t, rec);
  assert.deepEqual(visible.map((p) => p.name), ['Mensualidad General']);
});

test('planes: editar nombre y precio no toca otros planes y respeta los nuevos valores', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const plan = await createPlan(t, owner, { name: 'Mensualidad General', priceDop: 1500 });
  const other = await createPlan(t, owner, { name: 'Quincena', durationDays: 15, priceDop: 800 });
  const res = await t
    .http()
    .put(`/api/plans/${plan.id}`)
    .set(owner.auth)
    .send({ name: ' Mensualidad  General ', durationDays: 30, priceDop: '1800.50' })
    .expect(200);
  assert.equal(res.body.priceCents, 180050);
  assert.equal(res.body.name, 'Mensualidad General');
  const list = await plansOf(t, owner);
  assert.equal(list.find((p) => p.id === other.id)!.priceCents, 80000);
  // renombrar a un nombre ya usado por otro plan se rechaza
  await t.http().put(`/api/plans/${plan.id}`).set(owner.auth).send({ name: 'QUINCENA', durationDays: 30, priceDop: 1800 }).expect(409);
});

test('HU-03 E04 reactivación de un plan inactivo vuelve a mostrarse a recepción', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  const plan = await createPlan(t, owner);

  const off = await t.http().post(`/api/plans/${plan.id}/deactivate`).set(owner.auth).expect(200);
  assert.equal(off.body.active, false);
  assert.equal((await plansOf(t, rec)).length, 0); // inactivo: no aparece en el selector
  assert.equal((await plansOf(t, owner)).length, 1); // el dueño sí lo ve para reactivarlo

  const on = await t.http().post(`/api/plans/${plan.id}/activate`).set(owner.auth).expect(200);
  assert.equal(on.body.active, true);
  assert.equal((await plansOf(t, rec)).length, 1);
});

test('HU-03 E05 campos obligatorios vacíos al guardar un plan', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const res = await t.http().post('/api/plans').set(owner.auth).send({}).expect(400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['durationDays', 'name', 'priceDop']);
  const blank = await t.http().post('/api/plans').set(owner.auth).send({ name: '  ', durationDays: '', priceDop: '' }).expect(400);
  assert.deepEqual(Object.keys(blank.body.error.fields).sort(), ['durationDays', 'name', 'priceDop']);
  assert.equal((await plansOf(t, owner)).length, 0);
});

test('HU-03 E06 precio inválido: cero, negativo o no numérico', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  for (const priceDop of [0, -500, '-500', 'mil', '12abc', '1.234', '1,500']) {
    const res = await t.http().post('/api/plans').set(owner.auth).send({ name: 'X', durationDays: 30, priceDop }).expect(400);
    assert.match(res.body.error.fields.priceDop, /monto numérico mayor a cero/, `precio ${String(priceDop)}`);
  }
  assert.equal((await plansOf(t, owner)).length, 0);
});

test('HU-03 E07 duración inválida: menor a 1, decimal o texto', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  for (const durationDays of [0, -3, 15.5, '15.5', 'quince', '0']) {
    const res = await t.http().post('/api/plans').set(owner.auth).send({ name: 'X', durationDays, priceDop: 100 }).expect(400);
    assert.match(res.body.error.fields.durationDays, /entero de días mayor o igual a 1/, `duración ${String(durationDays)}`);
  }
  assert.equal((await plansOf(t, owner)).length, 0);
});

test('HU-03 E08 prevención de planes duplicados en el mismo gimnasio', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  await createPlan(t, owner, { name: 'Quincena', durationDays: 15 });
  const res = await t.http().post('/api/plans').set(owner.auth).send({ name: 'Quincena', durationDays: 15, priceDop: 700 }).expect(409);
  assert.equal(res.body.error.code, 'PLAN_DUPLICATE');
  assert.match(res.body.error.message, /Ya existe un plan con ese nombre/);
  assert.equal((await plansOf(t, owner)).length, 1);
});

test('HU-03 E09 duplicado con distinto formato (mayúsculas o espacios)', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  await createPlan(t, owner, { name: 'Mensualidad General' });
  for (const name of [' mensualidad general ', 'MENSUALIDAD GENERAL', 'Mensualidad    General']) {
    const res = await t.http().post('/api/plans').set(owner.auth).send({ name, durationDays: 30, priceDop: 1500 }).expect(409);
    assert.equal(res.body.error.code, 'PLAN_DUPLICATE');
  }
  assert.equal((await plansOf(t, owner)).length, 1);
});

test('HU-03 E10 la recepción solo ve planes activos en lectura: no puede crear, editar ni desactivar', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  const plan = await createPlan(t, owner, { name: 'Mensualidad', priceDop: 1500 });
  const body = { name: 'Barato', durationDays: 30, priceDop: 1 };

  await t.http().post('/api/plans').set(rec.auth).send(body).expect(403);
  await t.http().put(`/api/plans/${plan.id}`).set(rec.auth).send(body).expect(403);
  await t.http().post(`/api/plans/${plan.id}/deactivate`).set(rec.auth).expect(403);
  await t.http().post(`/api/plans/${plan.id}/activate`).set(rec.auth).expect(403);
  await t.http().get('/api/plans').expect(401);

  const seen = await plansOf(t, rec);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].priceCents, 150000); // tarifas intactas
});

test('HU-03 E11 el mismo nombre de plan en distintos gimnasios no genera conflicto', async () => {
  const t = createTestApp();
  const a = await registerOwner(t);
  const b = await registerOwner(t);
  await createPlan(t, a, { name: 'Mensualidad VIP' });
  const res = await t.http().post('/api/plans').set(b.auth).send({ name: 'Mensualidad VIP', durationDays: 30, priceDop: 2500 }).expect(201);
  assert.equal(res.body.priceCents, 250000);
  assert.equal((await plansOf(t, a)).length, 1);
  assert.equal((await plansOf(t, b)).length, 1);
});

test('HU-03 E12 aislamiento: un dueño no ve ni modifica planes de otro gimnasio', async () => {
  const t = createTestApp();
  const a = await registerOwner(t);
  const b = await registerOwner(t);
  const planB = await createPlan(t, b, { name: 'Plan B', priceDop: 999 });

  await t.http().put(`/api/plans/${planB.id}`).set(a.auth).send({ name: 'Hackeado', durationDays: 1, priceDop: 1 }).expect(404);
  await t.http().post(`/api/plans/${planB.id}/deactivate`).set(a.auth).expect(404);
  await t.http().post(`/api/plans/${planB.id}/activate`).set(a.auth).expect(404);
  assert.equal((await plansOf(t, a)).length, 0);

  const intact = (await plansOf(t, b))[0];
  assert.equal(intact.name, 'Plan B');
  assert.equal(intact.priceCents, 99900);
  assert.equal(intact.active, true);
  await t.http().put('/api/plans/abc').set(a.auth).send({ name: 'x', durationDays: 1, priceDop: 1 }).expect(404);
});
