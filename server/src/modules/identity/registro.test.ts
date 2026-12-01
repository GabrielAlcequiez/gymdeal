import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, get } from '../../shared/db/index.ts';
import { createTestApp, login, ownerInput, registerOwner, verificationToken, VALID_PASSWORD } from '../../shared/testing/index.ts';

const count = (t: ReturnType<typeof createTestApp>, table: string) =>
  get<{ n: number }>(t.ctx.db, `SELECT COUNT(*) AS n FROM ${table}`)!.n;

test('HU-01 E01 registro exitoso: crea tenant, rol Dueño y permite iniciar sesión tras confirmar el correo', async () => {
  const t = createTestApp();
  const input = ownerInput({ gymName: 'Power Gym' });
  const res = await t.http().post('/api/auth/register').send(input).expect(201);
  assert.equal(res.body.email, input.email);

  // el correo de verificación llegó a la bandeja
  assert.equal(t.ctx.mailer.list({ to: input.email, kind: 'VERIFICACION' }).length, 1);

  // antes de confirmar no puede entrar
  await t.http().post('/api/auth/login').send({ email: input.email, password: input.password }).expect(403);

  await t.http().post('/api/auth/verify').send({ token: verificationToken(t, input.email) }).expect(200);
  const acc = await login(t, input.email, input.password);

  const me = await t.http().get('/api/auth/me').set(acc.auth).expect(200);
  assert.equal(me.body.role, 'OWNER');
  assert.equal(me.body.gymName, 'Power Gym');
  assert.equal(me.body.mustChangePassword, false);

  const gym = await t.http().get(`/api/gyms/${acc.gymId}`).set(acc.auth).expect(200);
  assert.equal(gym.body.name, 'Power Gym');
  assert.equal(count(t, 'gyms'), 1);
});

test('HU-01 E02 bloqueo por correo duplicado', async () => {
  const t = createTestApp();
  await registerOwner(t, { email: 'ya@gym.com' });
  const res = await t.http().post('/api/auth/register').send(ownerInput({ email: 'ya@gym.com' })).expect(409);
  assert.equal(res.body.error.code, 'EMAIL_IN_USE');
  assert.match(res.body.error.message, /ya está en uso/);
  assert.ok(res.body.error.fields.email);
  assert.equal(count(t, 'users'), 1);
  assert.equal(count(t, 'gyms'), 1);
});

test('HU-01 E03 correo con mayúsculas o espacios se normaliza y se detecta como duplicado', async () => {
  const t = createTestApp();
  await registerOwner(t, { email: 'juan@gym.com' });
  const res = await t.http().post('/api/auth/register').send(ownerInput({ email: ' Juan@Gym.com ' })).expect(409);
  assert.equal(res.body.error.code, 'EMAIL_IN_USE');
  assert.equal(count(t, 'users'), 1);
});

test('HU-01 E04 campos obligatorios vacíos: no crea la cuenta y señala cada campo', async () => {
  const t = createTestApp();
  const all5 = await t.http().post('/api/auth/register').send({}).expect(400);
  assert.deepEqual(Object.keys(all5.body.error.fields).sort(), ['email', 'fullName', 'gymName', 'password', 'phone']);

  for (const field of ['gymName', 'fullName', 'email', 'phone', 'password'] as const) {
    const res = await t
      .http()
      .post('/api/auth/register')
      .send(ownerInput({ [field]: '   ' }))
      .expect(400);
    assert.ok(res.body.error.fields[field], `debe señalar ${field}`);
  }
  assert.equal(count(t, 'users'), 0);
  assert.equal(count(t, 'gyms'), 0);
});

test('HU-01 E05 formato de correo o teléfono inválido', async () => {
  const t = createTestApp();
  for (const email of ['juan@', 'Juan.com', 'sin espacios@x.com']) {
    const res = await t.http().post('/api/auth/register').send(ownerInput({ email })).expect(400);
    assert.match(res.body.error.fields.email, /correo válido/);
  }
  for (const phone of ['abc12345', '12345', '809-555-12ab', '+'.repeat(3)]) {
    const res = await t.http().post('/api/auth/register').send(ownerInput({ phone })).expect(400);
    assert.match(res.body.error.fields.phone, /teléfono válido/);
  }
  assert.equal(count(t, 'users'), 0);
});

test('HU-01 E06 contraseña débil: muestra los requisitos de la política', async () => {
  const t = createTestApp();
  for (const password of ['Corta1A', 'sinmayuscula1', 'SinNumeroAqui']) {
    const res = await t.http().post('/api/auth/register').send(ownerInput({ password })).expect(400);
    assert.match(res.body.error.fields.password, /8 caracteres.*mayúscula.*número/);
  }
  await t.http().post('/api/auth/register').send(ownerInput({ password: VALID_PASSWORD })).expect(201);
});

test('HU-01 E07 inicio de sesión con cuenta sin confirmar ofrece reenviar el enlace', async () => {
  const t = createTestApp();
  const input = ownerInput();
  await t.http().post('/api/auth/register').send(input).expect(201);
  const res = await t.http().post('/api/auth/login').send({ email: input.email, password: input.password }).expect(403);
  assert.equal(res.body.error.code, 'EMAIL_NOT_VERIFIED');
  assert.equal(res.body.error.canResend, true);
  assert.match(res.body.error.message, /confirmar tu correo/);
});

test('HU-01 E08 enlace vencido (24 h) o ya usado no activa la cuenta y ofrece reenviar', async () => {
  const t = createTestApp();
  const a = ownerInput();
  await t.http().post('/api/auth/register').send(a).expect(201);
  const oldToken = verificationToken(t, a.email);
  t.clock.advanceMs(24 * 3600 * 1000 + 60_000); // 24 h y 1 min
  const expired = await t.http().post('/api/auth/verify').send({ token: oldToken }).expect(400);
  assert.equal(expired.body.error.code, 'TOKEN_EXPIRED');
  assert.equal(expired.body.error.canResend, true);
  await t.http().post('/api/auth/login').send({ email: a.email, password: a.password }).expect(403);

  // ya usado
  const b = ownerInput();
  await t.http().post('/api/auth/register').send(b).expect(201);
  const tokenB = verificationToken(t, b.email);
  await t.http().post('/api/auth/verify').send({ token: tokenB }).expect(200);
  const used = await t.http().post('/api/auth/verify').send({ token: tokenB }).expect(400);
  assert.equal(used.body.error.code, 'TOKEN_USED');
  assert.equal(used.body.error.canResend, true);

  // token inexistente
  const bad = await t.http().post('/api/auth/verify').send({ token: 'no-existe' }).expect(400);
  assert.equal(bad.body.error.code, 'TOKEN_INVALID');
});

test('HU-01 E09 reenvío del correo: nuevo enlace válido 24 h e invalida el anterior', async () => {
  const t = createTestApp();
  const input = ownerInput();
  await t.http().post('/api/auth/register').send(input).expect(201);
  const first = verificationToken(t, input.email);

  t.clock.advanceMs(3600 * 1000); // 1 hora después
  await t.http().post('/api/auth/resend-verification').send({ email: ` ${input.email.toUpperCase()} ` }).expect(200);
  const second = verificationToken(t, input.email);
  assert.notEqual(first, second);
  assert.equal(t.ctx.mailer.list({ to: input.email, kind: 'VERIFICACION' }).length, 2);

  const old = await t.http().post('/api/auth/verify').send({ token: first }).expect(400);
  assert.equal(old.body.error.code, 'TOKEN_INVALIDATED');

  // el nuevo sigue válido 23 h después del reenvío, y vence a las 24 h
  const rows = all<{ expires_at: string }>(t.ctx.db, 'SELECT expires_at FROM email_verifications ORDER BY id DESC LIMIT 1');
  assert.equal(new Date(rows[0].expires_at).getTime(), t.clock.now().getTime() + 24 * 3600 * 1000);
  await t.http().post('/api/auth/verify').send({ token: second }).expect(200);

  // un correo desconocido recibe la misma respuesta genérica (sin revelar si existe)
  const generic = await t.http().post('/api/auth/resend-verification').send({ email: 'nadie@gym.com' }).expect(200);
  assert.ok(generic.body.message);
});

test('HU-01 E10 credenciales incorrectas: mensaje genérico que no revela si el correo existe', async () => {
  const t = createTestApp();
  const acc = await registerOwner(t, { email: 'existe@gym.com' });
  const wrongPass = await t.http().post('/api/auth/login').send({ email: acc.email, password: 'Incorrecta1' }).expect(401);
  const unknown = await t.http().post('/api/auth/login').send({ email: 'noexiste@gym.com', password: 'Incorrecta1' }).expect(401);
  assert.equal(wrongPass.body.error.message, 'Correo o contraseña incorrectos');
  assert.deepEqual(wrongPass.body.error, unknown.body.error);
});

test('HU-01 E11 nombre de gimnasio repetido crea un tenant independiente', async () => {
  const t = createTestApp();
  const a = await registerOwner(t, { gymName: 'Power Gym' });
  const b = await registerOwner(t, { gymName: 'Power Gym' });
  assert.notEqual(a.gymId, b.gymId);
  assert.equal(count(t, 'gyms'), 2);
});

test('HU-01 E12 aislamiento de datos entre gimnasios', async () => {
  const t = createTestApp();
  const a = await registerOwner(t);
  const b = await registerOwner(t);
  await t.http().get(`/api/gyms/${a.gymId}`).set(a.auth).expect(200);
  for (const id of [b.gymId, 9999]) {
    const res = await t.http().get(`/api/gyms/${id}`).set(a.auth).expect(404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
    assert.equal(JSON.stringify(res.body).includes(String(b.name)), false);
  }
  await t.http().get(`/api/gyms/${b.gymId}`).expect(401); // sin sesión
});
