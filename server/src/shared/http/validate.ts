import type { ZodType, z } from 'zod';
import { validationError, zodToFields } from '../errors/index.ts';

/** Valida `data` con un schema zod; lanza 400 VALIDATION con errores por campo. */
export function parse<S extends ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data ?? {});
  if (!result.success) throw validationError(zodToFields(result.error));
  return result.data;
}
