import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { tx } from '../../shared/db/index.ts';
import { AppError, notFound, unauthorized, validationError } from '../../shared/errors/index.ts';
import { normalizeEmail } from '../../shared/normalize/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { SessionRecord } from '../../shared/auth/index.ts';
import * as repo from './repo.ts';

export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export interface Me {
  userId: number;
  name: string;
  email: string;
  role: 'OWNER' | 'RECEPCION';
  gymId: number;
  gymName: string;
  mustChangePassword: boolean;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function createIdentityService(ctx: AppContext) {
  const { db, clock, mailer, config } = ctx;

  /** Crea un enlace de verificación (24 h) y lo envía por correo. */
  function issueVerification(user: { id: number; name: string; email: string; gym_id: number }) {
    const token = randomBytes(32).toString('hex');
    const now = clock.now();
    const expires = new Date(now.getTime() + VERIFICATION_TTL_MS);
    repo.insertVerification(db, user.id, sha256(token), expires.toISOString(), now.toISOString());
    mailer.send({
      to: user.email,
      gymId: user.gym_id,
      kind: 'VERIFICACION',
      subject: 'Confirma tu correo en GymDeal',
      body:
        `Hola ${user.name},\n\nConfirma tu correo para activar tu cuenta:\n` +
        `${config.appUrl}/verificar?token=${token}\n\n` +
        'Este enlace vence en 24 horas y solo puede usarse una vez.',
    });
  }

  function register(input: { gymName: string; fullName: string; email: string; phone: string; password: string }) {
    const email = normalizeEmail(input.email);
    if (repo.findUserByEmail(db, email)) throw emailInUse();
    const passwordHash = bcrypt.hashSync(input.password, config.bcryptRounds);
    const nowIso = clock.now().toISOString();
    const user = tx(db, () => {
      const gymId = repo.insertGym(db, input.gymName.trim(), nowIso);
      const id = repo.insertUser(db, {
        gymId,
        email,
        name: input.fullName.trim(),
        phone: input.phone.trim(),
        passwordHash,
        role: 'OWNER',
        emailVerified: false,
        mustChangePassword: false,
        createdAt: nowIso,
      });
      return { id, gym_id: gymId, name: input.fullName.trim(), email };
    });
    issueVerification(user);
    return { email };
  }

  function verify(token: string) {
    const row = repo.findVerification(db, sha256(token));
    if (!row) throw tokenError('TOKEN_INVALID', 'El enlace de verificación no es válido.');
    const user = repo.findUserById(db, row.user_id)!;
    const email = user.email;
    if (row.used_at) {
      throw tokenError('TOKEN_USED', 'Este enlace ya fue utilizado.', email, Boolean(user.email_verified));
    }
    if (row.invalidated_at) {
      throw tokenError('TOKEN_INVALIDATED', 'Este enlace ya no es válido porque solicitaste uno nuevo.', email);
    }
    const now = clock.now();
    if (now.getTime() > new Date(row.expires_at).getTime()) {
      throw tokenError('TOKEN_EXPIRED', 'Este enlace venció (duraba 24 horas).', email);
    }
    tx(db, () => {
      repo.markVerificationUsed(db, row.id, now.toISOString());
      repo.markEmailVerified(db, user.id);
    });
    return { verified: true, email };
  }

  /** Respuesta siempre genérica: no revela si el correo existe. */
  function resendVerification(emailInput: string) {
    const user = repo.findUserByEmail(db, normalizeEmail(emailInput));
    if (user && !user.email_verified) {
      tx(db, () => {
        repo.invalidatePendingVerifications(db, user.id, clock.now().toISOString());
      });
      issueVerification(user);
    }
  }

  function login(emailInput: string, password: string) {
    const user = repo.findUserByEmail(db, normalizeEmail(emailInput));
    const valid = user ? bcrypt.compareSync(password, user.password_hash) : bcrypt.compareSync(password, DUMMY_HASH);
    if (!user || !valid) throw unauthorized('Correo o contraseña incorrectos', 'INVALID_CREDENTIALS');
    if (!user.email_verified) {
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Debes confirmar tu correo electrónico antes de iniciar sesión. Revisa tu bandeja o reenvía el enlace.',
        { extra: { canResend: true, email: user.email } },
      );
    }
    if (!user.active) {
      throw unauthorized('Tu cuenta está desactivada. Contacta al dueño del gimnasio.', 'ACCOUNT_DISABLED');
    }
    return { userId: user.id, gymId: user.gym_id, role: user.role, name: user.name };
  }

  const staffView = (u: repo.UserRow) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: Boolean(u.active),
    mustChangePassword: Boolean(u.must_change_password),
    createdAt: u.created_at,
  });

  /** El límite de cuentas de recepción activas depende del plan del SaaS (gyms.max_receptionists). */
  function assertReceptionistCapacity(gymId: number) {
    const gym = repo.findGym(db, gymId)!;
    if (repo.countActiveReceptionists(db, gymId) >= gym.max_receptionists) {
      throw new AppError(
        409,
        'PLAN_LIMIT_REACHED',
        `Tu plan permite hasta ${gym.max_receptionists} cuentas de recepción activas. Desactiva una cuenta o mejora tu plan.`,
        { extra: { limit: gym.max_receptionists } },
      );
    }
  }

  function createReceptionist(gymId: number, input: { name: string; email: string; temporaryPassword: string }) {
    const email = normalizeEmail(input.email);
    if (repo.findUserByEmail(db, email)) throw emailInUse();
    assertReceptionistCapacity(gymId);
    const passwordHash = bcrypt.hashSync(input.temporaryPassword, config.bcryptRounds);
    const id = repo.insertUser(db, {
      gymId,
      email,
      name: input.name.trim(),
      phone: null,
      passwordHash,
      role: 'RECEPCION',
      emailVerified: true, // la cuenta la crea el dueño: no requiere verificación por correo
      mustChangePassword: true, // la contraseña temporal debe cambiarse en el primer ingreso
      createdAt: clock.now().toISOString(),
    });
    return staffView(repo.findUserInGym(db, gymId, id)!);
  }

  const listStaff = (gymId: number) => repo.listUsersByGym(db, gymId).map(staffView);

  /** Desactiva/reactiva (nunca elimina: el historial conserva el nombre). */
  function setStaffActive(session: { userId: number; gymId: number }, targetId: number, active: boolean) {
    const target = repo.findUserInGym(db, session.gymId, targetId);
    if (!target) throw notFound('Usuario no encontrado');
    if (!active) {
      if (target.id === session.userId || target.role === 'OWNER') {
        throw new AppError(
          409,
          'CANNOT_DEACTIVATE_OWNER',
          'No puedes desactivar la cuenta del dueño: el gimnasio no puede quedar sin administrador.',
        );
      }
    } else if (!target.active) {
      assertReceptionistCapacity(session.gymId);
    }
    repo.setUserActive(db, target.id, active);
    return staffView(repo.findUserInGym(db, session.gymId, target.id)!);
  }

  function changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = repo.findUserById(db, userId)!;
    if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
      throw validationError({ currentPassword: 'La contraseña actual es incorrecta' });
    }
    if (currentPassword === newPassword) {
      throw validationError({ newPassword: 'La nueva contraseña debe ser distinta a la actual' });
    }
    repo.updatePassword(db, userId, bcrypt.hashSync(newPassword, config.bcryptRounds), false);
  }

  function getMe(userId: number): Me {
    const user = repo.findUserById(db, userId);
    if (!user) throw unauthorized();
    const gym = repo.findGym(db, user.gym_id)!;
    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      gymId: user.gym_id,
      gymName: gym.name,
      mustChangePassword: Boolean(user.must_change_password),
    };
  }

  /** Usado por requireAuth en cada petición. */
  function loadSession(userId: number): SessionRecord | undefined {
    const u = repo.findUserById(db, userId);
    if (!u) return undefined;
    return {
      userId: u.id,
      gymId: u.gym_id,
      role: u.role,
      name: u.name,
      active: Boolean(u.active) && Boolean(u.email_verified),
      mustChangePassword: Boolean(u.must_change_password),
    };
  }

  function getGym(gymId: number) {
    const g = repo.findGym(db, gymId);
    if (!g) throw notFound('Gimnasio no encontrado');
    return { id: g.id, name: g.name, maxReceptionists: g.max_receptionists, createdAt: g.created_at };
  }

  return {
    register,
    verify,
    resendVerification,
    login,
    getMe,
    loadSession,
    getGym,
    createReceptionist,
    listStaff,
    setStaffActive,
    changePassword,
  };
}

export type IdentityService = ReturnType<typeof createIdentityService>;

// Hash fijo para igualar el tiempo de respuesta cuando el correo no existe.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 4);

function emailInUse(): AppError {
  const message = 'El correo ya está en uso. Inicia sesión o usa otro correo.';
  return new AppError(409, 'EMAIL_IN_USE', message, { fields: { email: message } });
}

function tokenError(code: string, message: string, email?: string, alreadyVerified = false): AppError {
  return new AppError(400, code, message, { extra: { canResend: true, email, alreadyVerified } });
}
