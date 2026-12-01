import { useCallback, useState } from 'react';
import { ApiError } from './api.ts';

/**
 * Envuelve una acción asíncrona (envío de formulario, botón…) con estado de
 * carga y error. `fields` trae los errores por campo que devuelve la API.
 * Los valores del formulario no se tocan: tras un fallo el usuario reintenta.
 */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      if (loading) return undefined; // evita doble envío mientras la petición sigue en curso
      setLoading(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (e) {
        setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', 'Ocurrió un error inesperado'));
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    [fn, loading],
  );

  return { run, loading, error, fields: error?.fields ?? {}, reset: () => setError(null) };
}
