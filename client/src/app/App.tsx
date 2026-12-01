import { NavLink, useRoutes } from 'react-router-dom';
import { useAuth } from '../shared/auth.tsx';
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

/**
 * Módulos del cliente, en orden. Cada rama de historia agrega el suyo aquí;
 * el resto de la app no cambia.
 */
const modules: ClientModule[] = [
  identityModule,
  plansModule,
  membersModule,
  shiftsModule,
  paymentsModule,
  checkinModule,
  reportsModule,
  cashupModule,
];

function Home() {
  const { me } = useAuth();
  return (
    <Card title="GymDeal">
      <p className="muted">{me ? `Hola, ${me.name}.` : 'Gestión de socios, cobros y accesos para gimnasios.'}</p>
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
          GymDeal
        </NavLink>
        <nav aria-label="Principal">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        {me && (
          <div className="row who">
            <span>
              {me.name} · {me.role === 'OWNER' ? 'Dueño' : 'Recepción'} · {me.gymName}
            </span>
            <Button variant="ghost" onClick={signOut} style={{ color: '#fff' }}>
              Salir
            </Button>
          </div>
        )}
      </header>
      <main>{routes}</main>
    </div>
  );
}
