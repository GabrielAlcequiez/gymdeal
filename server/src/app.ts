import express from 'express';
import type { Express } from 'express';
import { loadConfig } from './shared/config.ts';
import type { Config } from './shared/config.ts';
import { openDb } from './shared/db/index.ts';
import type { Db } from './shared/db/index.ts';
import { runMigrations } from './shared/db/migrate.ts';
import type { MigrationSource } from './shared/db/migrate.ts';
import { createMailer } from './shared/mailer/index.ts';
import { systemClock } from './shared/time/clock.ts';
import type { Clock } from './shared/time/clock.ts';
import { errorHandler, notFound } from './shared/errors/index.ts';
import type { AppContext } from './shared/context.ts';
import { fileURLToPath } from 'node:url';
import { createIdentityModule, migrations as identityMigrations } from './modules/identity/index.ts';
import { createPlansModule, migrations as plansMigrations } from './modules/plans/index.ts';

export interface CreateAppOptions {
  db?: Db;
  clock?: Clock;
  config?: Partial<Config>;
}

export interface App {
  app: Express;
  ctx: AppContext;
}

/**
 * Composición de la aplicación. Cada módulo se instancia aquí, en orden de
 * dependencia, y recibe solo lo que necesita (contexto + API pública de otros
 * módulos). Los módulos no se importan entre sí por rutas internas.
 */
export function createApp(opts: CreateAppOptions = {}): App {
  const config: Config = { ...loadConfig(), ...opts.config };
  const clock = opts.clock ?? systemClock();
  const db = opts.db ?? openDb(config.dbPath);
  const mailer = createMailer(db, clock, config);
  const ctx: AppContext = { db, clock, mailer, config };

  // --- módulos, en orden de dependencia (se agregan en cada rama de historia) ---
  const identity = createIdentityModule(ctx);
  const plans = createPlansModule(ctx, identity.auth);

  // Migraciones: primero el kernel, luego cada módulo en el mismo orden.
  const migrations: MigrationSource[] = [
    { module: 'shared', dir: fileURLToPath(new URL('./shared/migrations', import.meta.url)) },
    identityMigrations,
    plansMigrations,
  ];
  runMigrations(db, migrations);

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, today: clock.today() });
  });

  // Bandeja de correos de desarrollo (no hay SMTP real en la demo).
  if (config.devTools) {
    app.get('/api/dev/outbox', (req, res) => {
      const to = typeof req.query.to === 'string' ? req.query.to : undefined;
      res.json({ emails: mailer.list({ to, limit: 100 }) });
    });
  }

  app.use('/api', identity.router);
  app.use('/api', plans.router);

  app.use('/api', (_req, _res, next) => next(notFound('Ruta no encontrada', 'ROUTE_NOT_FOUND')));
  app.use(errorHandler);
  return { app, ctx };
}
