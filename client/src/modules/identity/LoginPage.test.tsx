import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../../shared/auth.tsx';
import { LoginPage } from './LoginPage.tsx';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const renderPage = () =>
  render(
    <MemoryRouter>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>,
  );

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('LoginPage', () => {
  it('en desarrollo ofrece acceso rápido con las cuentas de la demo', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/api/auth/login') return json({ token: 't' });
      return json({ userId: 1, name: 'Ana', email: 'ana@powergym.do', role: 'RECEPCION', gymId: 1, gymName: 'Power Gym', mustChangePassword: false });
    });
    renderPage();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Recepción · Ana' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const login = fetchMock.mock.calls.find(([i]) => String(i).endsWith('/api/auth/login'))!;
    expect(JSON.parse(String(login[1]!.body))).toEqual({ email: 'ana@powergym.do', password: 'Demo1234' });
  });

  it('con la cuenta sin confirmar ofrece reenviar el enlace', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json({ error: { code: 'EMAIL_NOT_VERIFIED', message: 'Debes confirmar tu correo electrónico antes de iniciar sesión.', canResend: true } }, 403),
    );
    renderPage();
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Correo electrónico'), 'nuevo@gym.com');
    await u.type(screen.getByLabelText('Contraseña'), 'Segura123');
    await u.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('button', { name: 'Reenviar enlace de verificación' })).toBeInTheDocument();
  });
});
