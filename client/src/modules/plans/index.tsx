import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { PlansPage } from './PlansPage.tsx';

export const plansModule: ClientModule = {
  nav: [{ to: '/planes', label: 'Planes', for: 'OWNER' }],
  routes: [
    {
      path: '/planes',
      element: (
        <RequireAuth role="OWNER">
          <PlansPage />
        </RequireAuth>
      ),
    },
  ],
};
