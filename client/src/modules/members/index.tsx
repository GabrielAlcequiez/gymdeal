import { RequireAuth } from '../../shared/auth.tsx';
import type { ClientModule } from '../../shared/module.ts';
import { MembersPage } from './MembersPage.tsx';

export type { Member } from './MembersPage.tsx';

export const membersModule: ClientModule = {
  nav: [{ to: '/socios', label: 'Socios' }],
  routes: [
    {
      path: '/socios',
      element: (
        <RequireAuth>
          <MembersPage />
        </RequireAuth>
      ),
    },
  ],
};
