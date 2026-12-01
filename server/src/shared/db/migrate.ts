import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tx, get, run } from './index.ts';
import type { Db } from './index.ts';

export interface MigrationSource {
  /** Nombre del módulo dueño de las migraciones. */
  module: string;
  /** Carpeta con archivos NNN_descripcion.sql. */
  dir: string;
}

/** Helper para que un módulo declare su carpeta: `migrationsOf(import.meta.url)`. */
export function migrationsOf(moduleName: string, importMetaUrl: string): MigrationSource {
  return { module: moduleName, dir: fileURLToPath(new URL('./migrations', importMetaUrl)) };
}

/** Aplica, en el orden recibido, las migraciones pendientes de cada módulo. */
export function runMigrations(db: Db, sources: MigrationSource[]): void {
  db.exec(
    `CREATE TABLE IF NOT EXISTS _migrations (
       module TEXT NOT NULL,
       name TEXT NOT NULL,
       applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
       PRIMARY KEY (module, name)
     )`,
  );
  for (const src of sources) {
    const files = readdirSync(src.dir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    for (const file of files) {
      const done = get(db, 'SELECT 1 AS ok FROM _migrations WHERE module = ? AND name = ?', src.module, file);
      if (done) continue;
      const sql = readFileSync(join(src.dir, file), 'utf8');
      tx(db, () => {
        db.exec(sql);
        run(db, 'INSERT INTO _migrations (module, name) VALUES (?, ?)', src.module, file);
      });
    }
  }
}
