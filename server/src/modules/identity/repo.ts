import { all, get, run } from '../../shared/db/index.ts';
import type { Db } from '../../shared/db/index.ts';
import type { Role } from '../../shared/auth/index.ts';

export interface UserRow {
  id: number;
  gym_id: number;
  email: string;
  name: string;
  phone: string | null;
  password_hash: string;
  role: Role;
  active: number;
  email_verified: number;
  must_change_password: number;
  created_at: string;
}

export interface GymRow {
  id: number;
  name: string;
  max_receptionists: number;
  created_at: string;
}

export interface VerificationRow {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  invalidated_at: string | null;
}

export const insertGym = (db: Db, name: string, createdAt: string): number =>
  run(db, 'INSERT INTO gyms (name, created_at) VALUES (?, ?)', name, createdAt).id;

export const findGym = (db: Db, id: number) => get<GymRow>(db, 'SELECT * FROM gyms WHERE id = ?', id);

export function insertUser(
  db: Db,
  u: {
    gymId: number;
    email: string;
    name: string;
    phone: string | null;
    passwordHash: string;
    role: Role;
    emailVerified: boolean;
    mustChangePassword: boolean;
    createdAt: string;
  },
): number {
  return run(
    db,
    `INSERT INTO users (gym_id, email, name, phone, password_hash, role, email_verified, must_change_password, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    u.gymId,
    u.email,
    u.name,
    u.phone,
    u.passwordHash,
    u.role,
    u.emailVerified ? 1 : 0,
    u.mustChangePassword ? 1 : 0,
    u.createdAt,
  ).id;
}

export const findUserByEmail = (db: Db, email: string) =>
  get<UserRow>(db, 'SELECT * FROM users WHERE email = ?', email);

export const findUserById = (db: Db, id: number) => get<UserRow>(db, 'SELECT * FROM users WHERE id = ?', id);

export const listUsersByGym = (db: Db, gymId: number) =>
  all<UserRow>(
    db,
    `SELECT * FROM users WHERE gym_id = ?
     ORDER BY CASE role WHEN 'OWNER' THEN 0 ELSE 1 END, name COLLATE NOCASE`,
    gymId,
  );

/** Busca un usuario SOLO dentro del gimnasio indicado (aislamiento). */
export const findUserInGym = (db: Db, gymId: number, userId: number) =>
  get<UserRow>(db, 'SELECT * FROM users WHERE id = ? AND gym_id = ?', userId, gymId);

export const countActiveReceptionists = (db: Db, gymId: number): number =>
  get<{ n: number }>(
    db,
    "SELECT COUNT(*) AS n FROM users WHERE gym_id = ? AND role = 'RECEPCION' AND active = 1",
    gymId,
  )!.n;

export const setUserActive = (db: Db, userId: number, active: boolean) =>
  run(db, 'UPDATE users SET active = ? WHERE id = ?', active ? 1 : 0, userId);

export const updatePassword = (db: Db, userId: number, passwordHash: string, mustChange: boolean) =>
  run(
    db,
    'UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?',
    passwordHash,
    mustChange ? 1 : 0,
    userId,
  );

export const markEmailVerified =(db: Db, userId: number) =>
  run(db, 'UPDATE users SET email_verified = 1 WHERE id = ?', userId);

export const insertVerification = (db: Db, userId: number, tokenHash: string, expiresAt: string, createdAt: string) =>
  run(
    db,
    'INSERT INTO email_verifications (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)',
    userId,
    tokenHash,
    expiresAt,
    createdAt,
  ).id;

export const findVerification = (db: Db, tokenHash: string) =>
  get<VerificationRow>(db, 'SELECT * FROM email_verifications WHERE token_hash = ?', tokenHash);

export const markVerificationUsed = (db: Db, id: number, at: string) =>
  run(db, 'UPDATE email_verifications SET used_at = ? WHERE id = ?', at, id);

/** Invalida los enlaces pendientes del usuario (al reenviar uno nuevo). */
export const invalidatePendingVerifications = (db: Db, userId: number, at: string) =>
  run(
    db,
    'UPDATE email_verifications SET invalidated_at = ? WHERE user_id = ? AND used_at IS NULL AND invalidated_at IS NULL',
    at,
    userId,
  );
