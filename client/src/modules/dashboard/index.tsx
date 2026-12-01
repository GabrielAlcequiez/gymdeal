import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { DashboardPage } from './DashboardPage.tsx';

export const dashboardModule: ClientModule = {
  nav: [{ to: '/dashboard', label: 'Dashboard', for: 'OWNER' }],
  routes: [
    {
      path: '/dashboard',
      element: (
        <RequireAuth role="OWNER">
          <DashboardPage />
        </RequireAuth>
      ),
    },
  ],
};
