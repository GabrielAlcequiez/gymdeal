import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { ChangePasswordPage } from './ChangePasswordPage.tsx';
import { DevOutboxPage } from './DevOutboxPage.tsx';
import { LoginPage } from './LoginPage.tsx';
import { RegisterPage } from './RegisterPage.tsx';
import { TeamPage } from './TeamPage.tsx';
import { VerifyEmailPage } from './VerifyEmailPage.tsx';

export const identityModule: ClientModule = {
  nav: [
    { to: '/login', label: 'Ingresar', for: 'guest' },
    { to: '/registro', label: 'Registrar gimnasio', for: 'guest' },
    { to: '/dev/bandeja', label: 'Bandeja dev', for: 'guest' },
    { to: '/equipo', label: 'Equipo', for: 'OWNER' },
  ],
  routes: [
    { path: '/registro', element: <RegisterPage /> },
    { path: '/login', element: <LoginPage /> },
    { path: '/verificar', element: <VerifyEmailPage /> },
    { path: '/dev/bandeja', element: <DevOutboxPage /> },
    {
      path: '/cambiar-contrasena',
      element: (
        <RequireAuth>
          <ChangePasswordPage />
        </RequireAuth>
      ),
    },
    {
      path: '/equipo',
      element: (
        <RequireAuth role="OWNER">
          <TeamPage />
        </RequireAuth>
      ),
    },
  ],
};
