/**
 * Reloj inyectable. República Dominicana es UTC-4 todo el año (sin horario de
 * verano), por eso las fechas locales se obtienen con la zona
 * America/Santo_Domingo y los límites de día se calculan con offset fijo.
 */
export const TIMEZONE = 'America/Santo_Domingo';
const UTC_OFFSET_HOURS = 4;

export interface Clock {
  now(): Date;
  /** Fecha local del negocio, formato YYYY-MM-DD. */
  today(): string;
}

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function localDate(d: Date): string {
  return fmt.format(d);
}

export function systemClock(): Clock {
  return { now: () => new Date(), today: () => localDate(new Date()) };
}

export interface TestClock extends Clock {
  set(iso: string): void;
  advanceMs(ms: number): void;
  advanceDays(days: number): void;
}

/** Reloj controlable para tests y para el seed de la demo. */
export function fixedClock(iso: string): TestClock {
  let current = new Date(iso);
  return {
    now: () => new Date(current),
    today: () => localDate(current),
    set(next) {
      current = new Date(next);
    },
    advanceMs(ms) {
      current = new Date(current.getTime() + ms);
    },
    advanceDays(days) {
      current = new Date(current.getTime() + days * 86_400_000);
    },
  };
}

/** Suma días a una fecha YYYY-MM-DD (aritmética de calendario pura). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Días de calendario entre a y b (a - b). Positivo si a es posterior. */
export function diffDays(a: string, b: string): number {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  const ta = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const tb = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((ta - tb) / 86_400_000);
}

/** Instante UTC (ISO) en que comienza el día local `date`. */
export function dayStartUtc(date: string): string {
  return `${date}T0${UTC_OFFSET_HOURS}:00:00.000Z`;
}

/** Instante UTC (ISO) exclusivo en que termina el día local `date`. */
export function dayEndUtc(date: string): string {
  return dayStartUtc(addDays(date, 1));
}

/** Primer día (YYYY-MM-01) del mes de la fecha local dada. */
export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Primer día del mes siguiente. */
export function nextMonthStart(date: string): string {
  const [y, m] = date.split('-').map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-01`;
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return addDays(date, 0) === date;
}
