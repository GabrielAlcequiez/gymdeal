import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlansPage } from './PlansPage.tsx';

const plan = { id: 1, name: 'Mensualidad General', durationDays: 30, priceCents: 150000, active: true };

afterEach(() => vi.restoreAllMocks());

describe('PlansPage', () => {
  it('muestra los planes con el precio en RD$', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ plans: [plan] })));
    render(<PlansPage />);
    expect(await screen.findByText('Mensualidad General')).toBeInTheDocument();
    expect(screen.getByText('RD$1,500.00')).toBeInTheDocument();
  });

  it('HU-03 E13 ante caída de red al guardar no pierde lo escrito y permite reintentar', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ plans: [] })));
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<PlansPage />);
    await screen.findByText('Aún no has creado planes.');

    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Nombre'), 'Quincena');
    await u.type(screen.getByLabelText('Duración (días)'), '15');
    await u.type(screen.getByLabelText('Precio (RD$)'), '800');
    await u.click(screen.getByRole('button', { name: 'Crear plan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo conectar/);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Quincena');
    expect(screen.getByLabelText('Duración (días)')).toHaveValue('15');
    expect(screen.getByLabelText('Precio (RD$)')).toHaveValue('800');
    expect(screen.getByRole('button', { name: 'Crear plan' })).toBeEnabled();
  });
});
