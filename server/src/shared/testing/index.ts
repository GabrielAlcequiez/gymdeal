import request from 'supertest';
import { createApp } from '../../app.ts';
import type { CreateAppOptions } from '../../app.ts';
import { openDb } from '../db/index.ts';
import { fixedClock } from '../time/clock.ts';

/** Fecha/hora base de los tests: miércoles 2026-12-02 10:00 en Santo Domingo. */
export const TEST_NOW = '2026-12-02T14:00:00.000Z';

/**
 * App completa con BD en memoria y reloj controlable. Cada llamada es
 * independiente, por lo que los tests no comparten estado.
 */
export function createTestApp(opts: CreateAppOptions & { now?: string } = {}) {
  const clock = opts.clock ?? fixedClock(opts.now ?? TEST_NOW);
  const db = opts.db ?? openDb(':memory:');
  const { app, ctx } = createApp({ ...opts, db, clock });
  const testClock = clock as ReturnType<typeof fixedClock>;
  return {
    app,
    ctx,
    clock: testClock,
    http: () => request(app),
  };
}

export type TestApp = ReturnType<typeof createTestApp>;
