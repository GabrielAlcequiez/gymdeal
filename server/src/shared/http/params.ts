import { notFound } from '../errors/index.ts';

/** Id numérico de ruta; cualquier valor inválido se trata como "no existe". */
export function idParam(value: unknown): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw notFound();
  return n;
}
