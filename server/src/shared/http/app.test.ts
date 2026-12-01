import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { createTestApp } from '../testing/index.ts';
import { createAuth, getSession, signToken } from '../auth/index.ts';
import type { SessionRecord } from '../auth/index.ts';
import { errorHandler } from '../errors/index.ts';
import { parse } from './validate.ts';

test('GET /api/health responde con la fecha local del reloj', async () => {
  const t = createTestApp();
  const res = await t.http().get('/api/health').expect(200);
  assert.deepEqual(res.body, { ok: true, today: '2026-12-02' });
});

test('rutas /api inexistentes devuelven 404 JSON', async () => {
  const t = createTestApp();
  const res = await t.http().get('/api/nada').expect(404);
  assert.equal(res.body.error.code, 'ROUTE_NOT_FOUND');
});

test('mailer: guarda ENVIADO, y FALLIDO si el servicio cae o no hay correo', () => {
  const t = createTestApp();
  const ok = t.ctx.mailer.send({ to: 'a@b.com', subject: 's', body: 'b', kind: 'TEST' });
  assert.equal(ok.status, 'ENVIADO');
  t.ctx.config.mailFail = true;
  assert.equal(t.ctx.mailer.send({ to: 'a@b.com', subject: 's', body: 'b', kind: 'TEST' }).status, 'FALLIDO');
  t.ctx.config.mailFail = false;
  assert.equal(t.ctx.mailer.send({ to: '  ', subject: 's', body: 'b', kind: 'TEST' }).status, 'FALLIDO');
  assert.equal(t.ctx.mailer.list({ to: 'A@b.com' }).length, 2);
});

test('GET /api/dev/outbox lista los correos', async () => {
  const t = createTestApp();
  t.ctx.mailer.send({ to: 'x@y.com', subject: 'Hola', body: 'cuerpo', kind: 'TEST' });
  const res = await t.http().get('/api/dev/outbox').expect(200);
  assert.equal(res.body.emails[0].subject, 'Hola');
});

test('parse lanza 400 VALIDATION con errores por campo', () => {
  const schema = z.object({ name: z.string().min(1, 'Obligatorio') });
  assert.throws(
    () => parse(schema, {}),
    (e: unknown) => (e as { status: number; fields: Record<string, string> }).status === 400,
  );
});

test('auth: sesión inactiva o con contraseña temporal se rechaza en cada petición', async () => {
  const config = { jwtSecret: 's3cret', jwtExpiresIn: '1h' };
  const record: SessionRecord = {
    userId: 7,
    gymId: 1,
    role: 'RECEPCION',
    name: 'Rec',
    active: true,
    mustChangePassword: false,
  };
  const auth = createAuth(config, (id) => (id === 7 ? record : undefined));
  const app = express();
  app.get('/p', auth.requireAuth, (_q, res) => res.json({ s: getSession(res) }));
  app.get('/owner', auth.requireAuth, auth.requireRole('OWNER'), (_q, res) => res.json({}));
  app.get('/me', auth.requireAuthAllowPasswordChange, (_q, res) => res.json({}));
  app.use(errorHandler);

  const token = signToken(config, record);
  const bearer = `Bearer ${token}`;
  await request(app).get('/p').expect(401);
  await request(app).get('/p').set('Authorization', bearer).expect(200);
  await request(app).get('/owner').set('Authorization', bearer).expect(403);

  record.mustChangePassword = true;
  const blocked = await request(app).get('/p').set('Authorization', bearer).expect(403);
  assert.equal(blocked.body.error.code, 'PASSWORD_CHANGE_REQUIRED');
  await request(app).get('/me').set('Authorization', bearer).expect(200);

  record.mustChangePassword = false;
  record.active = false;
  const inactive = await request(app).get('/p').set('Authorization', bearer).expect(401);
  assert.equal(inactive.body.error.code, 'SESSION_INACTIVE');
});
