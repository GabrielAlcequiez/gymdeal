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
  const { app, ctx } = createApp({ ...opts, db, clock, config: { bcryptRounds: 4, ...opts.config } });
  const testClock = clock as ReturnType<typeof fixedClock>;
  return {
    app,
    ctx,
    clock: testClock,
    http: () => request(app),
  };
}

export type TestApp = ReturnType<typeof createTestApp>;

export const VALID_PASSWORD = 'Segura123';

let seq = 0;

export interface RegisterInput {
  gymName?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
}

/** Datos válidos de registro; cada llamada genera un correo distinto. */
export function ownerInput(over: RegisterInput = {}) {
  seq += 1;
  return {
    gymName: `Gym ${seq}`,
    fullName: `Dueño ${seq}`,
    email: `dueno${seq}@gym.com`,
    phone: '809-555-1234',
    password: VALID_PASSWORD,
    ...over,
  };
}

/** Extrae el token del último correo de verificación enviado a `email`. */
export function verificationToken(t: TestApp, email: string): string {
  const mail = t.ctx.mailer.list({ to: email, kind: 'VERIFICACION', limit: 1 })[0];
  const m = mail?.body.match(/token=([a-f0-9]+)/);
  if (!m) throw new Error(`No hay correo de verificación para ${email}`);
  return m[1];
}

export interface Account {
  email: string;
  password: string;
  token: string;
  userId: number;
  gymId: number;
  name: string;
  auth: { Authorization: string };
}

/** Registra un dueño, confirma su correo e inicia sesión (flujo real por HTTP). */
export async function registerOwner(t: TestApp, over: RegisterInput = {}): Promise<Account> {
  const input = ownerInput(over);
  await t.http().post('/api/auth/register').send(input).expect(201);
  await t.http().post('/api/auth/verify').send({ token: verificationToken(t, input.email) }).expect(200);
  return login(t, input.email, input.password);
}

let staffSeq = 0;

/** El dueño crea una cuenta de recepción (queda con contraseña temporal pendiente de cambio). */
export async function createReceptionist(
  t: TestApp,
  owner: Account,
  over: { name?: string; email?: string; temporaryPassword?: string } = {},
) {
  staffSeq += 1;
  const body = {
    name: `Recepcionista ${staffSeq}`,
    email: `recep${staffSeq}@gym.com`,
    temporaryPassword: 'Temporal123',
    ...over,
  };
  const res = await t.http().post('/api/users').set(owner.auth).send(body).expect(201);
  return { ...body, id: res.body.id as number };
}

/** Crea una recepcionista, cambia su contraseña temporal y la deja con sesión lista para operar. */
export async function registerReceptionist(
  t: TestApp,
  owner: Account,
  over: { name?: string; email?: string; temporaryPassword?: string } = {},
): Promise<Account> {
  const r = await createReceptionist(t, owner, over);
  const first = await login(t, r.email, r.temporaryPassword);
  await t
    .http()
    .post('/api/auth/change-password')
    .set(first.auth)
    .send({ currentPassword: r.temporaryPassword, newPassword: VALID_PASSWORD })
    .expect(200);
  return login(t, r.email, VALID_PASSWORD);
}

let planSeq = 0;

export interface PlanView {
  id: number;
  name: string;
  durationDays: number;
  priceCents: number;
  active: boolean;
}

/** El dueño crea un plan (precio en DOP). Por defecto: mensual de RD$1,500. */
export async function createPlan(
  t: TestApp,
  owner: Account,
  over: { name?: string; durationDays?: number | string; priceDop?: number | string } = {},
): Promise<PlanView> {
  planSeq += 1;
  const body = { name: `Plan ${planSeq}`, durationDays: 30, priceDop: 1500, ...over };
  const res = await t.http().post('/api/plans').set(owner.auth).send(body).expect(201);
  return res.body as PlanView;
}

let memberSeq = 0;

export interface MemberViewT {
  id: number;
  fullName: string;
  document: string;
  checkinCode: string;
  status: 'VERDE' | 'AMARILLO' | 'ROJO';
  statusLabel: string;
  expiresOn: string | null;
  daysLeft: number | null;
  daysOverdue: number | null;
  planName: string | null;
}

/** Registra un socio por HTTP con datos válidos únicos (documento 001-NNNNNNN-N). */
export async function createMember(
  t: TestApp,
  who: Account,
  over: { fullName?: string; document?: string; email?: string; phone?: string } = {},
): Promise<MemberViewT> {
  memberSeq += 1;
  const n = String(memberSeq).padStart(7, '0');
  const body = {
    fullName: `Socio ${memberSeq}`,
    document: `001-${n}-1`,
    email: `socio${memberSeq}@mail.com`,
    phone: '809-555-0000',
    ...over,
  };
  const res = await t.http().post('/api/members').set(who.auth).send(body).expect(201);
  return res.body as MemberViewT;
}

/** Atajo de test: fija la fecha de vencimiento de un socio sin pasar por un pago. */
export function setMembershipExpiry(t: TestApp, gymId: number, memberId: number, expiresOn: string | null): void {
  t.ctx.db
    .prepare(
      `INSERT INTO memberships (member_id, gym_id, expires_on, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (member_id) DO UPDATE SET expires_on = excluded.expires_on`,
    )
    .run(memberId, gymId, expiresOn, t.clock.now().toISOString());
}

/** Inicia el turno del usuario (necesario para cobrar). */
export async function openShift(t: TestApp, who: Account) {
  const res = await t.http().post('/api/shifts/open').set(who.auth).expect(201);
  return res.body as { id: number; userId: number; openedAt: string };
}

export interface PayResult {
  payment: {
    id: number;
    amountCents: number;
    planName: string;
    method: string;
    reference: string | null;
    expiresBefore: string | null;
    expiresAfter: string;
    status: string;
    shiftId: number;
    createdByName: string;
    receiptStatus: string;
  };
  membership: { status: 'VERDE' | 'AMARILLO' | 'ROJO'; expiresOn: string | null };
  validUntil: string;
  receipt: { status: string; error: string | null };
  replay: boolean;
}

/** Registra un cobro por HTTP (requiere turno abierto). Devuelve la respuesta completa. */
export async function pay(
  t: TestApp,
  who: Account,
  body: { memberId: number; planId: number; method?: 'EFECTIVO' | 'TRANSFERENCIA'; reference?: string },
  idempotencyKey?: string,
): Promise<PayResult> {
  const req = t.http().post('/api/payments').set(who.auth);
  if (idempotencyKey) req.set('Idempotency-Key', idempotencyKey);
  const res = await req.send({ method: 'EFECTIVO', ...body });
  assertStatus(res.status, [200, 201], res.body);
  return res.body as PayResult;
}

function assertStatus(status: number, ok: number[], body: unknown) {
  if (!ok.includes(status)) throw new Error(`HTTP ${status}: ${JSON.stringify(body)}`);
}

export async function login(t: TestApp, email: string, password: string): Promise<Account> {
  const res = await t.http().post('/api/auth/login').send({ email, password }).expect(200);
  const { token, me } = res.body;
  return {
    email: me.email,
    password,
    token,
    userId: me.userId,
    gymId: me.gymId,
    name: me.name,
    auth: { Authorization: `Bearer ${token}` },
  };
}
