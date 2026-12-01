import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { forbidden, unauthorized } from '../errors/index.ts';
import type { Config } from '../config.ts';

export type Role = 'OWNER' | 'RECEPCION';

/** Contexto de la sesión autenticada, ya validado contra la BD. */
export interface Session {
  userId: number;
  gymId: number;
  role: Role;
  name: string;
}

export interface SessionRecord extends Session {
  active: boolean;
  mustChangePassword: boolean;
}

/**
 * Lo implementa el módulo `identity`. Se consulta en cada petición para que
 * desactivar a un usuario o exigirle cambio de contraseña surta efecto de
 * inmediato (HU-02 E6 y E10), aunque su JWT siga vigente.
 */
export type SessionLoader = (userId: number) => SessionRecord | undefined;

interface TokenPayload {
  sub: string;
  gid: number;
  role: Role;
}

export function signToken(config: Pick<Config, 'jwtSecret' | 'jwtExpiresIn'>, s: Session): string {
  const payload: TokenPayload = { sub: String(s.userId), gid: s.gymId, role: s.role };
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

const SESSION_KEY = 'session';

/** Devuelve la sesión que dejó `requireAuth` (lanza si no pasó por él). */
export function getSession(res: Response): Session {
  const s = res.locals[SESSION_KEY] as Session | undefined;
  if (!s) throw unauthorized();
  return s;
}

export interface Auth {
  /** Exige JWT válido, usuario activo y sin cambio de contraseña pendiente. */
  requireAuth: RequestHandler;
  /** Igual, pero deja pasar a quien debe cambiar su contraseña (solo para ese endpoint y /me). */
  requireAuthAllowPasswordChange: RequestHandler;
  requireRole: (...roles: Role[]) => RequestHandler;
}

export function createAuth(config: Pick<Config, 'jwtSecret'>, load: SessionLoader): Auth {
  const build =
    (allowPasswordChange: boolean): RequestHandler =>
    (req, res, next) => {
      const token = bearer(req);
      if (!token) throw unauthorized();
      let payload: TokenPayload;
      try {
        payload = jwt.verify(token, config.jwtSecret) as unknown as TokenPayload;
      } catch {
        throw unauthorized('Sesión inválida o expirada', 'SESSION_INVALID');
      }
      const rec = load(Number(payload.sub));
      if (!rec || !rec.active) {
        throw unauthorized('Tu cuenta no está activa', 'SESSION_INACTIVE');
      }
      if (rec.mustChangePassword && !allowPasswordChange) {
        throw forbidden('Debes cambiar tu contraseña temporal antes de continuar', 'PASSWORD_CHANGE_REQUIRED');
      }
      res.locals[SESSION_KEY] = {
        userId: rec.userId,
        gymId: rec.gymId,
        role: rec.role,
        name: rec.name,
      } satisfies Session;
      next();
    };

  return {
    requireAuth: build(false),
    requireAuthAllowPasswordChange: build(true),
    requireRole:
      (...roles) =>
      (_req, res, next) => {
        const s = getSession(res);
        if (!roles.includes(s.role)) throw forbidden();
        next();
      },
  };
}

function bearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h) return null;
  const [scheme, token] = h.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}
