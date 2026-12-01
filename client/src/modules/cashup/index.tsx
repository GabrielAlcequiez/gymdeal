import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { CashupPage } from './CashupPage.tsx';

export const cashupModule: ClientModule = {
  nav: [{ to: '/turno', label: 'Mi turno' }],
  routes: [
    {
      path: '/turno',
      element: (
        <RequireAuth>
          <CashupPage />
        </RequireAuth>
      ),
    },
  ],
};
