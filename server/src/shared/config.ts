import { fileURLToPath } from 'node:url';

export interface Config {
  port: number;
  dbPath: string;
  jwtSecret: string;
  /** Duración del JWT de sesión. */
  jwtExpiresIn: string;
  /** Simula caída del servicio de correo (HU-05 E7). Mutable en tests. */
  mailFail: boolean;
  /** URL pública del frontend, usada en los enlaces de los correos. */
  appUrl: string;
  /** Expone utilidades solo de desarrollo (bandeja de correos, login rápido). */
  devTools: boolean;
  /** Costo de bcrypt (bajo en tests para que sean rápidos). */
  bcryptRounds: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nodeEnv = env.NODE_ENV ?? 'development';
  return {
    port: Number(env.PORT ?? 3000),
    dbPath: env.DB_PATH ?? fileURLToPath(new URL('../../data/gymdeal.db', import.meta.url)),
    jwtSecret: env.JWT_SECRET ?? 'dev-only-secret-change-me',
    jwtExpiresIn: env.JWT_EXPIRES_IN ?? '12h',
    mailFail: env.MAIL_FAIL === '1',
    appUrl: env.APP_URL ?? 'http://localhost:5173',
    devTools: nodeEnv !== 'production',
    bcryptRounds: Number(env.BCRYPT_ROUNDS ?? 10),
  };
}
