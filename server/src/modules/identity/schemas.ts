import { z } from 'zod';
import { isValidEmail, isValidPhone, passwordIssues } from '../../shared/normalize/index.ts';

const required = (msg: string) => z.string({ error: msg }).trim().min(1, msg);

export const emailField = required('El correo es obligatorio').refine(isValidEmail, {
  message: 'Ingresa un correo válido, por ejemplo nombre@dominio.com',
});

export const phoneField = required('El teléfono es obligatorio').refine(isValidPhone, {
  message: 'Ingresa un teléfono válido de 10 a 15 dígitos, por ejemplo 809-555-1234',
});

export const passwordField = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(1, 'La contraseña es obligatoria')
  .refine((p) => passwordIssues(p).length === 0, {
    message: 'La contraseña debe tener mínimo 8 caracteres, una letra mayúscula y un número',
  });

export const registerSchema = z.object({
  gymName: required('El nombre del gimnasio es obligatorio'),
  fullName: required('El nombre completo es obligatorio'),
  email: emailField,
  phone: phoneField,
  password: passwordField,
});

export const createReceptionistSchema = z.object({
  name: required('El nombre es obligatorio'),
  email: emailField,
  temporaryPassword: z
    .string({ error: 'La contraseña temporal es obligatoria' })
    .min(1, 'La contraseña temporal es obligatoria')
    .refine((p) => passwordIssues(p).length === 0, {
      message: 'La contraseña debe tener mínimo 8 caracteres, una letra mayúscula y un número',
    }),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'La contraseña actual es obligatoria' }).min(1, 'La contraseña actual es obligatoria'),
  newPassword: passwordField,
});

export const loginSchema =z.object({
  email: z.string({ error: 'El correo es obligatorio' }).trim().min(1, 'El correo es obligatorio'),
  password: z.string({ error: 'La contraseña es obligatoria' }).min(1, 'La contraseña es obligatoria'),
});

export const verifySchema = z.object({ token: required('El enlace de verificación es obligatorio') });

export const resendSchema = z.object({ email: emailField });
