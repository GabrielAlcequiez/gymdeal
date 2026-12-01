import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { PaymentsPage } from './PaymentsPage.tsx';

export const paymentsModule: ClientModule = {
  nav: [{ to: '/cobros', label: 'Cobros' }],
  routes: [
    {
      path: '/cobros',
      element: (
        <RequireAuth>
          <PaymentsPage />
        </RequireAuth>
      ),
    },
  ],
};
