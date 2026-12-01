/**
 * Datos de demostración. Reinicia la base de datos y la llena RELATIVA A HOY:
 * siempre habrá socios en Verde, Amarillo (incluido "vence hoy") y Rojo, pagos anulados,
 * cierres de turno cuadrados, con faltante y con sobrante, y check-ins de hoy.
 *
 * Usa los endpoints reales de la API (registro, verificación, cobros, cierres…) con un reloj
 * controlado, de modo que cada dato nace por el mismo camino que en producción.
 *
 *   npm run seed -w server
 */
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import request from 'supertest';
import { createApp } from './app.ts';
import { loadConfig } from './shared/config.ts';
import { fixedClock, localDate } from './shared/time/clock.ts';

export const DEMO_PASSWORD = 'Demo1234';
const TEMP_PASSWORD = 'Temporal123';

const config = { ...loadConfig(), bcryptRounds: 8 };
if (config.dbPath !== ':memory:') {
  mkdirSync(dirname(config.dbPath), { recursive: true });
  for (const ext of ['', '-wal', '-shm']) rmSync(config.dbPath + ext, { force: true });
}

const realNow = new Date();
const today = localDate(realNow);
const [Y, M, D] = today.split('-').map(Number);
const clock = fixedClock(realNow.toISOString());
const { app, ctx } = createApp({ config, clock });

/** Fija el reloj a `offset` días respecto a hoy, a la hora local indicada (RD = UTC-4). */
const at = (offset: number, hour: number, minute = 0) =>
  clock.set(new Date(Date.UTC(Y, M - 1, D + offset, hour + 4, minute)).toISOString());

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(method: 'get' | 'post' | 'put', path: string, token: string | null, body?: object): Promise<Json> {
  let req = request(app)[method](path);
  if (token) req = req.set('Authorization', `Bearer ${token}`);
  const res = await (body ? req.send(body) : req);
  if (res.status >= 400) throw new Error(`${method.toUpperCase()} ${path} → ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

async function login(email: string, password: string): Promise<string> {
  return (await call('post', '/api/auth/login', null, { email, password })).token;
}

/** Registro → correo de verificación → login (flujo real). */
async function createGym(gymName: string, fullName: string, email: string) {
  await call('post', '/api/auth/register', null, { gymName, fullName, email, phone: '809-555-0100', password: DEMO_PASSWORD });
  const mail = ctx.mailer.list({ to: email, kind: 'VERIFICACION', limit: 1 })[0];
  await call('post', '/api/auth/verify', null, { token: mail.body.match(/token=([a-f0-9]+)/)![1] });
  const token = await login(email, DEMO_PASSWORD);
  const me = await call('get', '/api/auth/me', token);
  return { token, gymId: me.gymId as number };
}

/** El dueño crea la cuenta; la recepcionista cambia la contraseña temporal. */
async function createReceptionist(ownerToken: string, name: string, email: string) {
  await call('post', '/api/users', ownerToken, { name, email, temporaryPassword: TEMP_PASSWORD });
  const temp = await login(email, TEMP_PASSWORD);
  await call('post', '/api/auth/change-password', temp, { currentPassword: TEMP_PASSWORD, newPassword: DEMO_PASSWORD });
  return login(email, DEMO_PASSWORD);
}

async function main() {
  // ───────────── Power Gym (el gimnasio principal de la demo) ─────────────
  at(-45, 8);
  const power = await createGym('Power Gym', 'Gabriel Alcequiez', 'dueno@powergym.do');
  at(-45, 8, 30);
  const ana = await createReceptionist(power.token, 'Ana Recepción', 'ana@powergym.do');
  const luis = await createReceptionist(power.token, 'Luis Recepción', 'luis@powergym.do');
  const staff = { ana, luis } as const;

  at(-45, 9);
  const mensual = await call('post', '/api/plans', power.token, { name: 'Mensualidad General', durationDays: 30, priceDop: 1500 });
  const quincena = await call('post', '/api/plans', power.token, { name: 'Quincena', durationDays: 15, priceDop: 800 });
  const trimestral = await call('post', '/api/plans', power.token, { name: 'Trimestral', durationDays: 90, priceDop: 3900 });
  const promo = await call('post', '/api/plans', power.token, { name: 'Promo Verano', durationDays: 30, priceDop: 1000 });
  await call('post', `/api/plans/${promo.id}/deactivate`, power.token);
  const price = new Map<number, number>([
    [mensual.id, 1500],
    [quincena.id, 800],
    [trimestral.id, 3900],
  ]);

  at(-45, 10);
  const people = [
    ['Carlos Méndez', '001-1000001-1'],
    ['Luisa Fernández', '001-1000002-2'],
    ['Pedro Santana', '001-1000003-3'],
    ['Marta Rosario', '001-1000004-4'],
    ['Jorge Peña', '001-1000005-5'],
    ['Elena Castillo', '001-1000006-6'],
    ['Rafael Núñez', '001-1000007-7'],
    ['Sofía Almonte', '001-1000008-8'],
    ['Andrés Polanco', '001-1000009-9'],
    ['Camila Reyes', '001-1000010-0'],
  ] as const;
  const member: Record<string, { id: number; code: string }> = {};
  for (const [i, [name, document]] of people.entries()) {
    const first = name.split(' ')[0];
    const m = await call('post', '/api/members', ana, {
      fullName: name,
      document,
      email: `${first.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}${i}@correo.do`,
      phone: `809-555-${String(1000 + i)}`,
    });
    member[first] = { id: m.id, code: m.checkinCode };
  }

  // Historial de cobros (día relativo a hoy). Genera: Verde, Amarillo, "vence hoy", Rojo, sin membresía y acumulación.
  interface Pay {
    day: number;
    who: keyof typeof staff;
    member: string;
    plan: number;
    method: 'EFECTIVO' | 'TRANSFERENCIA';
    reference?: string;
  }
  const history: Pay[] = [
    { day: -40, who: 'ana', member: 'Jorge', plan: mensual.id, method: 'EFECTIVO' }, //          vence -10 → Rojo
    { day: -33, who: 'luis', member: 'Elena', plan: mensual.id, method: 'TRANSFERENCIA', reference: 'BHD 7731' }, // -3 → Rojo
    { day: -30, who: 'ana', member: 'Marta', plan: mensual.id, method: 'EFECTIVO' }, //          vence hoy → Amarillo
    { day: -28, who: 'ana', member: 'Pedro', plan: mensual.id, method: 'EFECTIVO' }, //          +2 → Amarillo
    { day: -20, who: 'luis', member: 'Sofía', plan: mensual.id, method: 'EFECTIVO' }, //         +10…
    { day: -15, who: 'luis', member: 'Andrés', plan: trimestral.id, method: 'TRANSFERENCIA', reference: 'Banreservas 4410' },
    { day: -12, who: 'luis', member: 'Camila', plan: mensual.id, method: 'EFECTIVO' }, //        se anula al día siguiente
    { day: -10, who: 'luis', member: 'Carlos', plan: mensual.id, method: 'EFECTIVO' }, //        +20 → Verde
    { day: -5, who: 'ana', member: 'Luisa', plan: quincena.id, method: 'TRANSFERENCIA', reference: 'Popular 5521' },
    { day: -5, who: 'luis', member: 'Sofía', plan: mensual.id, method: 'EFECTIVO' }, //         renovación anticipada: +40
  ];
  // Cierres de turno que no cuadran, para mostrar faltante y sobrante: [día, quién] → diferencia en RD$
  const closingDelta = new Map<string, { delta: number; note?: string }>([
    ['-28|ana', { delta: -150, note: 'Se entregó un vuelto de más' }],
    ['-10|luis', { delta: 200 }],
  ]);

  const days = [...new Set(history.map((h) => h.day))].sort((a, b) => a - b);
  for (const day of days) {
    const events = history.filter((h) => h.day === day);
    const shifts = new Map<keyof typeof staff, number>();
    at(day, 9);
    for (const w of new Set(events.map((e) => e.who))) shifts.set(w, (await call('post', '/api/shifts/open', staff[w])).id);
    let hour = 10;
    for (const e of events) {
      at(day, hour++);
      await call('post', '/api/payments', staff[e.who], {
        memberId: member[e.member].id,
        planId: e.plan,
        method: e.method,
        reference: e.reference,
      });
    }
    at(day, 20);
    for (const [w, shiftId] of shifts) {
      const expected = events.filter((e) => e.who === w && e.method === 'EFECTIVO').reduce((s, e) => s + price.get(e.plan)!, 0);
      const adj = closingDelta.get(`${day}|${w}`);
      await call('post', `/api/shifts/${shiftId}/close`, staff[w], {
        declaredCash: expected + (adj?.delta ?? 0),
        note: adj?.note,
      });
    }
    if (day === -12) {
      // el dueño anula el cobro duplicado de Camila al día siguiente (queda auditado)
      at(-11, 11);
      const camila = (await call('get', `/api/payments?memberId=${member.Camila.id}`, power.token)).payments[0];
      await call('post', `/api/payments/${camila.id}/void`, power.token, { reason: 'Cobrado por error: el socio ya había pagado' });
    }
  }

  // Ayer: asistencia de socios vigentes
  at(-1, 10);
  for (const name of ['Carlos', 'Sofía', 'Andrés', 'Luisa']) {
    clock.advanceMs(60_000);
    await call('post', '/api/checkin', ana, { value: member[name].code });
  }

  // ───────────── Hoy (hora real) ─────────────
  clock.set(realNow.toISOString());
  await call('post', '/api/shifts/open', luis); // el turno de Luis queda abierto; Ana puede "Iniciar turno" en la demo
  const valentina = await call('post', '/api/members', luis, {
    fullName: 'Valentina Cruz',
    document: '001-1000011-1',
    email: 'valentina@correo.do',
    phone: '809-555-1011',
  });
  member.Valentina = { id: valentina.id, code: valentina.checkinCode };
  await call('post', '/api/payments', luis, { memberId: valentina.id, planId: mensual.id, method: 'EFECTIVO' });
  for (const name of ['Carlos', 'Luisa', 'Pedro', 'Marta', 'Andrés', 'Sofía', 'Valentina']) {
    clock.advanceMs(30_000);
    await call('post', '/api/checkin', luis, { value: member[name].code });
  }
  await call('post', '/api/checkin', luis, { value: member.Jorge.code }); // Rojo: acceso denegado

  // ───────────── Iron House (otro gimnasio: demuestra el aislamiento) ─────────────
  const iron = await createGym('Iron House', 'Pedro Almánzar', 'dueno@ironhouse.do');
  await call('post', '/api/plans', iron.token, { name: 'Mensual Iron', durationDays: 30, priceDop: 2200 });
  await call('post', '/api/members', iron.token, { fullName: 'Socio de Iron House', document: '001-2000001-1', email: 'iron1@correo.do', phone: '809-555-2001' });

  const rows = ctx.db.prepare('SELECT (SELECT COUNT(*) FROM members) AS members, (SELECT COUNT(*) FROM payments) AS payments').get() as {
    members: number;
    payments: number;
  };
  ctx.db.close();

  const line = '─'.repeat(64);
  console.log(`\n${line}\n Datos de demostración listos (${rows.members} socios, ${rows.payments} pagos)\n${line}`);
  console.log(` Contraseña de todas las cuentas: ${DEMO_PASSWORD}`);
  console.log(' Power Gym   · Dueño     dueno@powergym.do');
  console.log(' Power Gym   · Recepción ana@powergym.do  (sin turno abierto)');
  console.log(' Power Gym   · Recepción luis@powergym.do (turno abierto)');
  console.log(' Iron House  · Dueño     dueno@ironhouse.do');
  console.log(' Códigos de check-in:');
  for (const [name, m] of Object.entries(member)) console.log(`   ${name.padEnd(10)} ${m.code}`);
  console.log(`${line}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
