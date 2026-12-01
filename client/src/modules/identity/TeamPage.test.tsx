import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TeamPage } from './TeamPage.tsx';

const owner = { id: 1, name: 'Dueño', email: 'd@gym.com', role: 'OWNER', active: true, mustChangePassword: false };
const rec = { id: 2, name: 'Ana', email: 'ana@gym.com', role: 'RECEPCION', active: true, mustChangePassword: false };

afterEach(() => vi.restoreAllMocks());

describe('TeamPage', () => {
  it('lista el equipo; el dueño no tiene botón de desactivar y la recepción sí', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ users: [owner, rec] })));
    render(<TeamPage />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Desactivar' })).toHaveLength(1);
  });

  it('muestra el aviso del límite del plan al crear una cuenta', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ users: [owner, rec] })));
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'PLAN_LIMIT_REACHED', message: 'Tu plan permite hasta 3 cuentas de recepción activas.' } }), { status: 409 }),
    );
    render(<TeamPage />);
    await screen.findByText('Ana');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Nombre'), 'Luis');
    await u.type(screen.getByLabelText('Correo'), 'luis@gym.com');
    await u.type(screen.getByLabelText('Contraseña temporal'), 'Temporal123');
    await u.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/hasta 3 cuentas/);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Luis'); // conserva lo escrito
  });
});
