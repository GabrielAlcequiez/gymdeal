import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../shared/auth.tsx';
import { App } from './App.tsx';

describe('App', () => {
  it('muestra la portada sin sesión', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'GymDeal' })).toBeInTheDocument();
  });
});
