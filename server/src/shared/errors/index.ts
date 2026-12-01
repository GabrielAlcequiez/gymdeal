import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export type FieldErrors = Record<string, string>;

/** Error de negocio con código HTTP y código estable para el cliente. */
export class AppError extends Error {
  status: number;
  code: string;
  fields?: FieldErrors;
  extra?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    opts: { fields?: FieldErrors; extra?: Record<string, unknown> } = {},
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = opts.fields;
    this.extra = opts.extra;
  }
}

export const badRequest = (code: string, message: string, fields?: FieldErrors) =>
  new AppError(400, code, message, { fields });
export const validationError = (fields: FieldErrors, message = 'Datos inválidos') =>
  new AppError(400, 'VALIDATION', message, { fields });
export const unauthorized = (message = 'No autenticado', code = 'UNAUTHENTICATED') =>
  new AppError(401, code, message);
export const forbidden = (message = 'No tienes permiso para esta acción', code = 'FORBIDDEN') =>
  new AppError(403, code, message);
export const notFound = (message = 'No encontrado', code = 'NOT_FOUND') =>
  new AppError(404, code, message);
export const conflict = (code: string, message: string, extra?: Record<string, unknown>) =>
  new AppError(409, code, message, { extra });

export function zodToFields(err: ZodError): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || '_';
    if (!(key in fields)) fields[key] = issue.message;
  }
  return fields;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, fields: err.fields, ...err.extra },
    });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: { code: 'VALIDATION', message: 'Datos inválidos', fields: zodToFields(err) },
    });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_JSON', message: 'JSON inválido' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Error interno del servidor' } });
};
