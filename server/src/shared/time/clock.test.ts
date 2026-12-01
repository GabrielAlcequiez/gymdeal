import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dayEndUtc,
  dayStartUtc,
  diffDays,
  fixedClock,
  isValidDate,
  localDate,
  monthStart,
  nextMonthStart,
} from './clock.ts';

test('localDate usa la zona de Santo Domingo (UTC-4)', () => {
  // 01:00 UTC del 2 de diciembre aún es 1 de diciembre a las 21:00 en RD
  assert.equal(localDate(new Date('2026-12-02T01:00:00Z')), '2026-12-01');
  assert.equal(localDate(new Date('2026-12-02T04:00:00Z')), '2026-12-02');
});

test('addDays y diffDays cruzan meses y años', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(diffDays('2026-12-18', '2026-12-10'), 8);
  assert.equal(diffDays('2026-12-10', '2026-12-18'), -8);
});

test('límites de día y mes en UTC', () => {
  assert.equal(dayStartUtc('2026-12-02'), '2026-12-02T04:00:00.000Z');
  assert.equal(dayEndUtc('2026-12-02'), '2026-12-03T04:00:00.000Z');
  assert.equal(monthStart('2026-12-15'), '2026-12-01');
  assert.equal(nextMonthStart('2026-12-15'), '2027-01-01');
});

test('isValidDate rechaza fechas imposibles', () => {
  assert.equal(isValidDate('2026-02-29'), false);
  assert.equal(isValidDate('2026-12-31'), true);
  assert.equal(isValidDate('31/12/2026'), false);
});

test('fixedClock se puede adelantar', () => {
  const c = fixedClock('2026-12-02T14:00:00Z');
  assert.equal(c.today(), '2026-12-02');
  c.advanceDays(1);
  assert.equal(c.today(), '2026-12-03');
  c.advanceMs(60_000);
  assert.equal(c.now().toISOString(), '2026-12-03T14:01:00.000Z');
});
