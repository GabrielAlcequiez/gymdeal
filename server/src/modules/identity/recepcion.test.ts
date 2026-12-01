import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../../shared/db/index.ts';
import {
  createReceptionist,
  createTestApp,
  login,
  registerOwner,
  registerReceptionist,
  VALID_PASSWORD,
} from '../../shared/testing/index.ts';

test('HU-02 E01 creación de recepcionista: inicia sesión únicamente dentro del gimnasio del dueño', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const other = await registerOwner(t);
  const r = await createReceptionist(t, owner, { name: 'Ana Recepción', email: 'ana@gym.com', temporaryPassword: 'Temporal123' });

  const acc = await login(t, 'ana@gym.com', 'Temporal123');
  assert.equal(acc.gymId, owner.gymId);
  const me = await t.http().get('/api/auth/me').set(acc.auth).expect(200);
  assert.equal(me.body.role, 'RECEPCION');
  assert.equal(me.body.gymName.length > 0, true);

  const ready = await registerReceptionist(t, owner);
  await t.http().get(`/api/gyms/${owner.gymId}`).set(ready.auth).expect(200);
  await t.http().get(`/api/gyms/${other.gymId}`).set(ready.auth).expect(404);
  assert.ok(r.id);
});

test('HU-02 E03 campos obligatorios vacíos al crear recepcionista', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const res = await t.http().post('/api/users').set(owner.auth).send({}).expect(400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['email', 'name', 'temporaryPassword']);
  const staff = await t.http().get('/api/users').set(owner.auth).expect(200);
  assert.equal(staff.body.users.length, 1); // solo el dueño
});

test('HU-02 E04 correo duplicado en este gimnasio o en cualquier otro', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const other = await registerOwner(t, { email: 'otro@gym.com' });
  const rec = await createReceptionist(t, owner, { email: 'rec@gym.com' });

  for (const email of [rec.email, ' REC@gym.com ', other.email, owner.email]) {
    const res = await t
      .http()
      .post('/api/users')
      .set(owner.auth)
      .send({ name: 'Otra', email, temporaryPassword: 'Temporal123' })
      .expect(409);
    assert.equal(res.body.error.code, 'EMAIL_IN_USE');
    assert.match(res.body.error.message, /ya está en uso/);
  }
});

test('HU-02 E05 límite de cuentas de recepción según el plan: bloquea crear y reactivar', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  run(t.ctx.db, 'UPDATE gyms SET max_receptionists = 2 WHERE id = ?', owner.gymId);
  const a = await createReceptionist(t, owner);
  await createReceptionist(t, owner);

  const blocked = await t
    .http()
    .post('/api/users')
    .set(owner.auth)
    .send({ name: 'Tercera', email: 'tercera@gym.com', temporaryPassword: 'Temporal123' })
    .expect(409);
  assert.equal(blocked.body.error.code, 'PLAN_LIMIT_REACHED');
  assert.match(blocked.body.error.message, /hasta 2 cuentas/);

  // liberar un cupo permite crear otra; luego reactivar la primera queda bloqueado por el límite
  await t.http().post(`/api/users/${a.id}/deactivate`).set(owner.auth).expect(200);
  await t.http().post('/api/users').set(owner.auth).send({ name: 'Tercera', email: 'tercera@gym.com', temporaryPassword: 'Temporal123' }).expect(201);
  const react = await t.http().post(`/api/users/${a.id}/activate`).set(owner.auth).expect(409);
  assert.equal(react.body.error.code, 'PLAN_LIMIT_REACHED');
});

test('HU-02 E06 la contraseña temporal debe cambiarse antes de usar cualquier otra función', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const r = await createReceptionist(t, owner, { temporaryPassword: 'Temporal123' });
  const acc = await login(t, r.email, 'Temporal123');

  const me = await t.http().get('/api/auth/me').set(acc.auth).expect(200);
  assert.equal(me.body.mustChangePassword, true);
  const blocked = await t.http().get(`/api/gyms/${acc.gymId}`).set(acc.auth).expect(403);
  assert.equal(blocked.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

  // la nueva debe cumplir la política y ser distinta
  const weak = await t
    .http()
    .post('/api/auth/change-password')
    .set(acc.auth)
    .send({ currentPassword: 'Temporal123', newPassword: 'debil' })
    .expect(400);
  assert.match(weak.body.error.fields.newPassword, /8 caracteres/);
  const wrong = await t
    .http()
    .post('/api/auth/change-password')
    .set(acc.auth)
    .send({ currentPassword: 'Incorrecta1', newPassword: VALID_PASSWORD })
    .expect(400);
  assert.ok(wrong.body.error.fields.currentPassword);
  await t.http().post('/api/auth/change-password').set(acc.auth).send({ currentPassword: 'Temporal123', newPassword: 'Temporal123' }).expect(400);

  await t
    .http()
    .post('/api/auth/change-password')
    .set(acc.auth)
    .send({ currentPassword: 'Temporal123', newPassword: VALID_PASSWORD })
    .expect(200);
  await t.http().get(`/api/gyms/${acc.gymId}`).set(acc.auth).expect(200); // el mismo token ya funciona
  await t.http().post('/api/auth/login').send({ email: r.email, password: 'Temporal123' }).expect(401);
});

test('HU-02 E10 desactivar recepcionista: no inicia sesión y una sesión abierta es rechazada', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  await t.http().get(`/api/gyms/${rec.gymId}`).set(rec.auth).expect(200); // sesión abierta

  const res = await t.http().post(`/api/users/${rec.userId}/deactivate`).set(owner.auth).expect(200);
  assert.equal(res.body.active, false);

  const rejected = await t.http().get(`/api/gyms/${rec.gymId}`).set(rec.auth).expect(401);
  assert.equal(rejected.body.error.code, 'SESSION_INACTIVE');
  const denied = await t.http().post('/api/auth/login').send({ email: rec.email, password: VALID_PASSWORD }).expect(401);
  assert.equal(denied.body.error.code, 'ACCOUNT_DISABLED');
});

test('HU-02 E12 reactivación de recepcionista dentro del límite del plan', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  await t.http().post(`/api/users/${rec.userId}/deactivate`).set(owner.auth).expect(200);
  const res = await t.http().post(`/api/users/${rec.userId}/activate`).set(owner.auth).expect(200);
  assert.equal(res.body.active, true);
  const back = await login(t, rec.email, VALID_PASSWORD);
  await t.http().get(`/api/gyms/${back.gymId}`).set(back.auth).expect(200);
});

test('HU-02 E13 el dueño no puede desactivarse a sí mismo', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const res = await t.http().post(`/api/users/${owner.userId}/deactivate`).set(owner.auth).expect(409);
  assert.equal(res.body.error.code, 'CANNOT_DEACTIVATE_OWNER');
  await t.http().get('/api/auth/me').set(owner.auth).expect(200);
});

test('gestión de cuentas: la recepción no puede administrar usuarios y no ve cuentas de otros gimnasios', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const other = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);
  const foreign = await registerReceptionist(t, other);

  await t.http().get('/api/users').set(rec.auth).expect(403);
  await t.http().post('/api/users').set(rec.auth).send({ name: 'X', email: 'x@gym.com', temporaryPassword: 'Temporal123' }).expect(403);
  await t.http().post(`/api/users/${rec.userId}/deactivate`).set(rec.auth).expect(403);
  await t.http().get('/api/users').expect(401);

  // el dueño A no puede tocar usuarios del gimnasio B (404, sin cambios)
  await t.http().post(`/api/users/${foreign.userId}/deactivate`).set(owner.auth).expect(404);
  await t.http().get('/api/gyms/' + foreign.gymId).set(foreign.auth).expect(200);
  const list = await t.http().get('/api/users').set(owner.auth).expect(200);
  assert.equal(list.body.users.every((u: { email: string }) => u.email !== foreign.email), true);
  assert.equal(JSON.stringify(list.body).includes('password'), false);
});
