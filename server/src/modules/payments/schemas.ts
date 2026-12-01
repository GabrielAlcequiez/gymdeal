import { z } from 'zod';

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

export const listQuerySchema = z.object({
  memberId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
