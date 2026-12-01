import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { ReportsPage } from './ReportsPage.tsx';

export const reportsModule: ClientModule = {
  nav: [{ to: '/reportes', label: 'Ingresos', for: 'OWNER' }],
  routes: [
    {
      path: '/reportes',
      element: (
        <RequireAuth role="OWNER">
          <ReportsPage />
        </RequireAuth>
      ),
    },
  ],
};
