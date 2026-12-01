import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { CheckinPage } from './CheckinPage.tsx';

export const checkinModule: ClientModule = {
  nav: [{ to: '/checkin', label: 'Check-in' }],
  routes: [
    {
      path: '/checkin',
      element: (
        <RequireAuth>
          <CheckinPage />
        </RequireAuth>
      ),
    },
  ],
};
