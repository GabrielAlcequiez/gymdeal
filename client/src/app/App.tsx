import { NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from '../shared/auth.tsx';
import type { Role } from '../shared/auth.tsx';
import { Button, Card } from '../shared/ui.tsx';

/**
 * Registro de módulos del cliente. Cada rama de historia agrega aquí su
 * entrada de navegación y sus rutas; el resto de la app no cambia.
 */
export interface NavItem {
  to: string;
  label: string;
  /** Si se define, solo ese rol ve el enlace. */
  role?: Role;
}
export const navItems: NavItem[] = [];

function Home() {
  const { me } = useAuth();
  return (
    <Card title="GymDeal">
      <p className="muted">
        {me ? `Hola, ${me.name}.` : 'Gestión de socios, cobros y accesos para gimnasios.'}
      </p>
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

export function App() {
  const { me, signOut } = useAuth();
  const items = navItems.filter((i) => !i.role || i.role === me?.role);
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
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          {/* --- rutas de módulos (se agregan en cada rama de historia) --- */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
