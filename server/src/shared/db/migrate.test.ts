import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { all, openDb, tx, run } from './index.ts';
import { runMigrations } from './migrate.ts';

test('las migraciones se aplican en orden y solo una vez', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gym-mig-'));
  writeFileSync(join(dir, '001_a.sql'), 'CREATE TABLE a (id INTEGER PRIMARY KEY);');
  writeFileSync(join(dir, '002_b.sql'), 'CREATE TABLE b (id INTEGER PRIMARY KEY);');
  const db = openDb(':memory:');
  runMigrations(db, [{ module: 'm', dir }]);
  runMigrations(db, [{ module: 'm', dir }]); // idempotente
  const names = all<{ name: string }>(db, 'SELECT name FROM _migrations ORDER BY name').map((r) => r.name);
  assert.deepEqual(names, ['001_a.sql', '002_b.sql']);
});

test('tx revierte todo si falla', () => {
  const db = openDb(':memory:');
  db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)');
  assert.throws(() =>
    tx(db, () => {
      run(db, 'INSERT INTO t (v) VALUES (?)', 'x');
      throw new Error('boom');
    }),
  );
  assert.equal(all(db, 'SELECT * FROM t').length, 0);
});
