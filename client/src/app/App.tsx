import { useState } from 'react';
import { Link, Navigate, NavLink, useRoutes } from 'react-router-dom';
import { useAuth } from '../shared/auth.tsx';
import { currentTheme, toggleTheme } from '../shared/theme.ts';
import type { Theme } from '../shared/theme.ts';
import type { ClientModule, NavItem } from '../shared/module.ts';
import { Button, Card } from '../shared/ui.tsx';
import { identityModule } from '../modules/identity/index.tsx';
import { plansModule } from '../modules/plans/index.tsx';
import { membersModule } from '../modules/members/index.tsx';
import { shiftsModule } from '../modules/shifts/index.tsx';
import { paymentsModule } from '../modules/payments/index.tsx';
import { checkinModule } from '../modules/checkin/index.tsx';
import { reportsModule } from '../modules/reports/index.tsx';
import { cashupModule } from '../modules/cashup/index.tsx';
import { dashboardModule } from '../modules/dashboard/index.tsx';

/**
 * Módulos del cliente, en orden. Cada rama de historia agrega el suyo aquí;
 * el resto de la app no cambia.
 */
const modules: ClientModule[] = [
  dashboardModule,
  identityModule,
  plansModule,
  membersModule,
  shiftsModule,
  paymentsModule,
  checkinModule,
  reportsModule,
  cashupModule,
];

/** Portada: el dueño aterriza en el dashboard y la recepción en el check-in. */
function Home() {
  const { me, loading } = useAuth();
  if (loading) return <p className="muted center">Cargando…</p>;
  if (me) return <Navigate to={me.role === 'OWNER' ? '/dashboard' : '/checkin'} replace />;
  return (
    <Card title="GymDeal">
      <p className="muted">Gestión de socios, cobros y accesos para gimnasios.</p>
      <div className="row">
        <Link to="/registro">Registra tu gimnasio</Link>
        <Link to="/login">Inicia sesión</Link>
      </div>
    </Card>
  );
}

function NotFound() {
  return (
    <Card title="Página no encontrada">
      <p className="muted">La ruta que buscas no existe.</p>
    </Card>
  );
}

function visible(item: NavItem, role: 'OWNER' | 'RECEPCION' | undefined): boolean {
  const who = item.for ?? 'user';
  if (who === 'guest') return !role;
  if (!role) return false;
  return who === 'user' || who === role;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const next = theme === 'dark' ? 'claro' : 'oscuro';
  return (
    <Button
      variant="ghost"
      className="icon-btn"
      aria-label={`Cambiar a tema ${next}`}
      title={`Tema ${next}`}
      onClick={() => setTheme(toggleTheme())}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        {theme === 'dark' ? (
          <>
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3m10 0h1.5M3.4 3.4l1 1m7.2 7.2 1 1m0-9.2-1 1m-7.2 7.2-1 1" />
          </>
        ) : (
          <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" />
        )}
      </svg>
    </Button>
  );
}

export function App() {
  const { me, signOut } = useAuth();
  const items = modules.flatMap((m) => m.nav ?? []).filter((i) => visible(i, me?.role));
  const routes = useRoutes([
    { path: '/', element: <Home /> },
    ...modules.flatMap((m) => m.routes),
    { path: '*', element: <NotFound /> },
  ]);
  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M2.5 6v4M5 4.5v7M11 4.5v7M13.5 6v4M5 8h6" />
            </svg>
          </span>
          GymDeal
        </NavLink>
        <nav aria-label="Principal">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="who">
          <ThemeToggle />
          {me && (
            <>
              <span className="avatar" aria-hidden="true">
                {initials(me.name)}
              </span>
              <span className="who-text">
                <strong>{me.name}</strong>
                <small>
                  {me.role === 'OWNER' ? 'Dueño' : 'Recepción'} · {me.gymName}
                </small>
              </span>
              <Button variant="secondary" onClick={signOut}>
                Salir
              </Button>
            </>
          )}
        </div>
      </header>
      <main>{routes}</main>
    </div>
  );
}
