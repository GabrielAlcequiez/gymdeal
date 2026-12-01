import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { PaymentHistoryPage } from './PaymentHistoryPage.tsx';
import { PaymentsPage } from './PaymentsPage.tsx';

export const paymentsModule: ClientModule = {
  nav: [
    { to: '/cobros', label: 'Cobros' },
    { to: '/pagos', label: 'Historial' },
  ],
  routes: [
    {
      path: '/cobros',
      element: (
        <RequireAuth>
          <PaymentsPage />
        </RequireAuth>
      ),
    },
    {
      path: '/pagos',
      element: (
        <RequireAuth>
          <PaymentHistoryPage />
        </RequireAuth>
      ),
    },
  ],
};
