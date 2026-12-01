import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, ApiError, tokenStore } from './api.ts';

export type Role = 'OWNER' | 'RECEPCION';

export interface Me {
  userId: number;
  name: string;
  email: string;
  role: Role;
  gymId: number;
  gymName: string;
  mustChangePassword: boolean;
}

interface AuthState {
  me: Me | null;
  /** true mientras se valida el token guardado al abrir la app. */
  loading: boolean;
  signIn: (token: string) => Promise<Me>;
  signOut: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const load = useCallback(async () => {
    try {
      setMe(await api<Me>('/auth/me'));
    } catch (e) {
      if (e instanceof ApiError && e.status !== 0) tokenStore.clear();
      setMe(null);
    }
  }, []);

  useEffect(() => {
    if (!tokenStore.get()) return;
    void load().finally(() => setLoading(false));
  }, [load]);

  const value = useMemo<AuthState>(
    () => ({
      me,
      loading,
      signIn: async (token) => {
        tokenStore.set(token);
        const m = await api<Me>('/auth/me');
        setMe(m);
        return m;
      },
      signOut: () => {
        tokenStore.clear();
        setMe(null);
      },
      refresh: load,
    }),
    [me, loading, load],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}

/** Protege rutas: exige sesión y, opcionalmente, un rol. */
export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted center">Cargando…</p>;
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.mustChangePassword && location.pathname !== '/cambiar-contrasena') {
    return <Navigate to="/cambiar-contrasena" replace />;
  }
  if (role && me.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}
