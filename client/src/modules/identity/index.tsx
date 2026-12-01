import type { ClientModule } from '../../shared/module.ts';
import { DevOutboxPage } from './DevOutboxPage.tsx';
import { LoginPage } from './LoginPage.tsx';
import { RegisterPage } from './RegisterPage.tsx';
import { VerifyEmailPage } from './VerifyEmailPage.tsx';

export const identityModule: ClientModule = {
  nav: [
    { to: '/login', label: 'Ingresar', for: 'guest' },
    { to: '/registro', label: 'Registrar gimnasio', for: 'guest' },
    { to: '/dev/bandeja', label: 'Bandeja dev', for: 'guest' },
  ],
  routes: [
    { path: '/registro', element: <RegisterPage /> },
    { path: '/login', element: <LoginPage /> },
    { path: '/verificar', element: <VerifyEmailPage /> },
    { path: '/dev/bandeja', element: <DevOutboxPage /> },
  ],
};
