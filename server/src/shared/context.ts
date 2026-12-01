import type { Db } from './db/index.ts';
import type { Clock } from './time/clock.ts';
import type { Mailer } from './mailer/index.ts';
import type { Config } from './config.ts';

/** Dependencias transversales que reciben todos los módulos. */
export interface AppContext {
  db: Db;
  clock: Clock;
  mailer: Mailer;
  config: Config;
}
