import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, openShift, registerOwner, registerReceptionist } from '../../shared/testing/index.ts';

test('turnos: se inicia con un botón, solo uno abierto por usuario y cada usuario ve el suyo', async () => {
  const t = createTestApp();
  const owner = await registerOwner(t);
  const rec = await registerReceptionist(t, owner);

  const none = await t.http().get('/api/shifts/current').set(rec.auth).expect(200);
  assert.equal(none.body.shift, null);

  const shift = await openShift(t, rec);
  assert.equal(shift.userId, rec.userId);
  const dup = await t.http().post('/api/shifts/open').set(rec.auth).expect(409);
  assert.equal(dup.body.error.code, 'SHIFT_ALREADY_OPEN');

  const mine = await t.http().get('/api/shifts/current').set(rec.auth).expect(200);
  assert.equal(mine.body.shift.id, shift.id);
  const ownersView = await t.http().get('/api/shifts/current').set(owner.auth).expect(200);
  assert.equal(ownersView.body.shift, null);
  await t.http().post('/api/shifts/open').expect(401);
});
