import { z } from 'zod';
import { isValidDate } from '../../shared/time/clock.ts';

/** Monto en DOP ≥ 0 (hasta 2 decimales) → centavos; null si no es válido (vacío, negativo, texto). */
export function parseCashCents(v: unknown): number | null {
  let s: string;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    s = String(v);
  } else if (typeof v === 'string') {
    s = v.trim();
  } else return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

const MSG_AMOUNT = 'Ingresa un monto válido mayor o igual a cero';

export const closeSchema = z.object({
  declaredCash: z
    .union([z.string(), z.number()], { error: 'El efectivo contado es obligatorio' })
    .refine((v) => !(typeof v === 'string' && v.trim() === ''), { message: 'El efectivo contado es obligatorio' })
    .refine((v) => parseCashCents(v) !== null, { message: MSG_AMOUNT })
    .transform((v) => parseCashCents(v)!),
  note: z
    .string()
    .trim()
    .max(500, 'La nota no puede superar los 500 caracteres')
    .optional()
    .transform((v) => v || null),
});

const date = z.string().refine(isValidDate, { message: 'Fecha inválida (AAAA-MM-DD)' });
export const closingsQuery = z.object({ from: date.optional(), to: date.optional() });
