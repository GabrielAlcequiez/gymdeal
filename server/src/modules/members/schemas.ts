import { z } from 'zod';
import { isValidEmail, isValidPhone } from '../../shared/normalize/index.ts';

const required = (msg: string) => z.string({ error: msg }).trim().min(1, msg);

export const memberSchema = z.object({
  fullName: required('El nombre completo es obligatorio'),
  document: required('El documento de identidad es obligatorio'),
  email: required('El correo es obligatorio').refine(isValidEmail, {
    message: 'Ingresa un correo válido, por ejemplo nombre@dominio.com',
  }),
  phone: required('El teléfono es obligatorio').refine(isValidPhone, {
    message: 'Ingresa un teléfono válido de 10 a 15 dígitos, por ejemplo 809-555-1234',
  }),
});

export type MemberInput = z.infer<typeof memberSchema>;

export const listQuerySchema = z.object({
  q: z.string().optional(),
  status: z.enum(['VERDE', 'AMARILLO', 'ROJO']).optional(),
});
