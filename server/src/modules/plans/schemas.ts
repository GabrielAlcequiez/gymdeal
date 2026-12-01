import { z } from 'zod';

/** Entero de días ≥ 1 desde número o texto de dígitos; null si no es válido. */
export function parseDays(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1 ? v : null;
  if (typeof v === 'string' && /^\s*\d+\s*$/.test(v)) {
    const n = Number(v);
    return n >= 1 ? n : null;
  }
  return null;
}

/** Monto en DOP (hasta 2 decimales, > 0) → centavos; null si no es válido. */
export function parsePriceCents(v: unknown): number | null {
  let s: string;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    s = String(v);
  } else if (typeof v === 'string') {
    s = v.trim();
  } else return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return cents > 0 ? cents : null;
}

const present = (v: unknown) => !(v === undefined || v === null || (typeof v === 'string' && v.trim() === ''));

export const planSchema = z.object({
  name: z.string({ error: 'El nombre es obligatorio' }).trim().min(1, 'El nombre es obligatorio'),
  durationDays: z
    .union([z.string(), z.number()], { error: 'La duración es obligatoria' })
    .refine(present, { message: 'La duración es obligatoria' })
    .refine((v) => parseDays(v) !== null, {
      message: 'La duración debe ser un número entero de días mayor o igual a 1',
    })
    .transform((v) => parseDays(v)!),
  priceDop: z
    .union([z.string(), z.number()], { error: 'El precio es obligatorio' })
    .refine(present, { message: 'El precio es obligatorio' })
    .refine((v) => parsePriceCents(v) !== null, {
      message: 'El precio en DOP debe ser un monto numérico mayor a cero',
    })
    .transform((v) => parsePriceCents(v)!),
});

export type PlanInput = z.infer<typeof planSchema>;
