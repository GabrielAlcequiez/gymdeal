import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../../shared/time/clock.ts';
import {
  createMember,
  createTestApp,
  registerOwner,
  registerReceptionist,
  setMembershipExpiry,
} from '../../shared/testing/index.ts';
import type { MemberViewT, TestApp } from '../../shared/testing/index.ts';

const find = async (t: TestApp, who: { auth: Record<string, string> }, q?: string, status?: string) =>
  (await t.http().get('/api/members').query({ q, status }).set(who.auth).expect(200)).body.members as MemberViewT[];

const valid = { fullName: 'Juan Pérez', document: '001-0000000-0', email: 'juan@mail.com', phone: '809-555-1234' };

test('HU-04 E01 alta de socio: guarda, genera código único de check-in y queda Sin Membresía', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  for (const who of [owner, rec]) {
    const res = await t
      .http()
      .post('/api/members')
      .set(who.auth)
      .send({ ...valid, document: who === owner ? '001-0000000-0' : '001-1111111-1', email: ' Juan@Mail.COM ' })
      .expect(201);
    assert.match(res.body.checkinCode, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(res.body.status, 'ROJO');
    assert.equal(res.body.statusLabel, 'Sin membresía activa');
    assert.equal(res.body.expiresOn, null);
    assert.equal(res.body.email, 'juan@mail.com');
  }
  assert.equal((await find(t, owner)).length, 2);
});

test('HU-04 E02 duplicado en el mismo gimnasio: impide el alta y muestra el perfil existente', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const first = await createMember(t, owner, valid);
  const res = await t.http().post('/api/members').set(owner.auth).send({ ...valid, fullName: 'Otro Nombre' }).expect(409);
  assert.equal(res.body.error.code, 'MEMBER_DUPLICATE');
  assert.equal(res.body.error.existing.id, first.id);
  assert.equal(res.body.error.existing.fullName, 'Juan Pérez');
  assert.equal((await find(t, owner)).length, 1);
});

test('HU-04 E03 búsqueda rápida por nombre, documento o código y filtro por estado', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const today = t.clock.today();
  const verde = await createMember(t, owner, { fullName: 'Ana Verde', document: '001-1000000-1' });
  const amarillo = await createMember(t, owner, { fullName: 'Beto Amarillo', document: '001-2000000-2' });
  const rojo = await createMember(t, owner, { fullName: 'Carla Roja', document: '001-3000000-3' });
  setMembershipExpiry(t, owner.gymId, verde.id, addDays(today, 10));
  setMembershipExpiry(t, owner.gymId, amarillo.id, addDays(today, 2));
  setMembershipExpiry(t, owner.gymId, rojo.id, addDays(today, -5));

  assert.deepEqual((await find(t, owner, 'beto')).map((m) => m.id), [amarillo.id]);
  assert.deepEqual((await find(t, owner, '001-3000000-3')).map((m) => m.id), [rojo.id]);
  assert.deepEqual((await find(t, owner, '0013000000-3')).map((m) => m.id), [rojo.id]); // documento sin guiones
  assert.deepEqual((await find(t, owner, verde.checkinCode.toLowerCase())).map((m) => m.id), [verde.id]);

  assert.deepEqual((await find(t, owner, undefined, 'VERDE')).map((m) => m.id), [verde.id]);
  assert.deepEqual((await find(t, owner, undefined, 'AMARILLO')).map((m) => m.id), [amarillo.id]);
  const rojos = await find(t, owner, undefined, 'ROJO');
  assert.deepEqual(rojos.map((m) => m.id), [rojo.id]);
  assert.equal(rojos[0].daysOverdue, 5);
  assert.equal(rojos[0].expiresOn, addDays(today, -5));
  assert.equal(rojos[0].document, '001-3000000-3');
  const all3 = await find(t, owner);
  assert.equal(all3.length, 3);
  await t.http().get('/api/members').query({ status: 'AZUL' }).set(owner.auth).expect(400);
});

test('HU-04 E04 campos obligatorios vacíos: no guarda y señala cada campo', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const res = await t.http().post('/api/members').set(owner.auth).send({}).expect(400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['document', 'email', 'fullName', 'phone']);
  for (const field of ['fullName', 'document', 'email', 'phone'] as const) {
    const r = await t.http().post('/api/members').set(owner.auth).send({ ...valid, [field]: '  ' }).expect(400);
    assert.ok(r.body.error.fields[field], field);
  }
  assert.equal((await find(t, owner)).length, 0);
});

test('HU-04 E05 formato de correo inválido', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  for (const email of ['juan@', 'Juan.com', 'a b@c.com']) {
    const res = await t.http().post('/api/members').set(owner.auth).send({ ...valid, email }).expect(400);
    assert.match(res.body.error.fields.email, /correo válido/);
  }
  assert.equal((await find(t, owner)).length, 0);
});

test('HU-04 E06 formato de teléfono inválido', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  for (const phone of ['809-ABC-1234', '123', '809*555*1234', '8095551234567890']) {
    const res = await t.http().post('/api/members').set(owner.auth).send({ ...valid, phone }).expect(400);
    assert.match(res.body.error.fields.phone, /teléfono válido/, phone);
  }
  assert.equal((await find(t, owner)).length, 0);
});

test('socios: una búsqueda sin coincidencias devuelve una lista vacía', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  await createMember(t, owner, valid);
  assert.deepEqual(await find(t, owner, 'zzzz-no-existe'), []);
});

test('HU-04 E08 duplicado con distinto formato de documento', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  await createMember(t, owner, valid);
  for (const document of ['00100000000', ' 001-0000000-0 ', '001 0000000 0']) {
    const res = await t.http().post('/api/members').set(owner.auth).send({ ...valid, document }).expect(409);
    assert.equal(res.body.error.code, 'MEMBER_DUPLICATE');
    assert.ok(res.body.error.existing.id);
  }
  assert.equal((await find(t, owner)).length, 1);
});

test('HU-04 E09 búsqueda tolerante a mayúsculas, acentos y espacios', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const jose = await createMember(t, owner, { fullName: 'José Pérez' });
  await createMember(t, owner, { fullName: 'María López' });
  for (const q of ['jose perez', 'JOSÉ', ' Pérez ', 'José   PEREZ', 'jose']) {
    assert.deepEqual((await find(t, owner, q)).map((m) => m.id), [jose.id], q);
  }
});

test('HU-04 E11 el mismo documento en otro gimnasio crea un socio independiente', async () => {
  const t = createTestApp();
  const a = await registerOwner(t);
  const b = await registerOwner(t);
  const ma = await createMember(t, a, valid);
  const mb = await createMember(t, b, valid);
  assert.notEqual(ma.id, mb.id);
  assert.equal((await find(t, a)).length, 1);
  assert.equal((await find(t, b)).length, 1);
});

test('HU-04 E12 aislamiento de datos entre gimnasios', async () => {
  const t = createTestApp();
  const a = await registerOwner(t);
  const b = await registerOwner(t);
  const rb = await registerReceptionist(t, b);
  const memberB = await createMember(t, b, { fullName: 'Socio de B', document: '001-9999999-9' });

  await t.http().get(`/api/members/${memberB.id}`).set(a.auth).expect(404);
  await t.http().get(`/api/members/${memberB.id}`).set(rb.auth).expect(200);
  assert.deepEqual(await find(t, a), []);
  assert.deepEqual(await find(t, a, 'Socio de B'), []);
  assert.deepEqual(await find(t, a, '001-9999999-9'), []);
  assert.deepEqual(await find(t, a, memberB.checkinCode), []);
  await t.http().get('/api/members').expect(401);
});

test('HU-04 E13 si el código generado ya existe, genera otro automáticamente sin error', async () => {
  // rng determinista: las 6 primeras tiradas producen AAAAAA, las siguientes 6 repiten
  // AAAAAA (colisión) y el tercer bloque produce BBBBBB.
  let n = 0;
  const rng = () => {
    const block = Math.floor(n++ / 6);
    return block === 2 ? 1 / 32 + 0.001 : 0;
  };
  const t = createTestApp({ rng });
  const owner = await registerOwner(t);
  const first = await createMember(t, owner);
  assert.equal(first.checkinCode, 'AAAAAA');
  const second = await createMember(t, owner);
  assert.equal(second.checkinCode, 'BBBBBB');
  assert.notEqual(first.checkinCode, second.checkinCode);
});
