import { z } from 'zod';
import { isValidDate } from '../../shared/time/clock.ts';

const idField = (msg: string) =>
  z
    .union([z.number(), z.string()], { error: msg })
    .refine((v) => String(v).trim() !== '' && Number.isInteger(Number(v)) && Number(v) >= 1, { message: msg })
    .transform((v) => Number(v));

/**
 * El monto NO forma parte del cuerpo: lo fija el sistema desde el plan (HU-05 E3).
 * Cualquier campo extra (p. ej. `amount`) se descarta.
 */
export const paymentSchema = z.object({
  memberId: idField('Selecciona un socio'),
  planId: idField('Selecciona un plan'),
  method: z.enum(['EFECTIVO', 'TRANSFERENCIA'], { error: 'Selecciona el método de pago' }),
  reference: z
    .string()
    .trim()
    .max(50, 'La referencia no puede superar los 50 caracteres')
    .optional(),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export const MIN_REASON = 10;

/** Motivo obligatorio y descriptivo: sin espacios en blanco y de al menos 10 caracteres. */
const reasonField = z
  .string({ error: 'El motivo es obligatorio' })
  .trim()
  .min(1, 'El motivo es obligatorio')
  .min(MIN_REASON, `El motivo debe ser descriptivo (mínimo ${MIN_REASON} caracteres)`);

export const voidSchema = z.object({ reason: reasonField });

export const adjustSchema = z.object({
  expiresOn: z
    .string({ error: 'La nueva fecha de vencimiento es obligatoria' })
    .trim()
    .refine(isValidDate, { message: 'Ingresa una fecha válida (AAAA-MM-DD)' }),
  reason: reasonField,
});

export const listQuerySchema =z.object({
  memberId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
