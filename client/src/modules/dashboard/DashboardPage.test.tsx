import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardPage } from './DashboardPage.tsx';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const cards = { activeMembers: 12, overdueMembers: 3, monthSalesCents: 4520000, todayCheckins: 27, totalMembers: 15 };
const rojo = { id: 1, fullName: 'Carla Roja', phone: '809-333-3333', planName: 'Mensual', expiresOn: '2026-11-27', status: 'ROJO', statusLabel: 'Vencida hace 5 días' };

function mockApi(c: unknown, rows: unknown[]) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/dashboard') return json({ cards: c });
    return json({ members: url.searchParams.get('status') === 'ROJO' ? rows.filter((r) => (r as { status: string }).status === 'ROJO') : rows });
  });
}

afterEach(() => vi.restoreAllMocks());

describe('DashboardPage', () => {
  it('HU-10 E01 muestra las 4 tarjetas con sus valores', async () => {
    mockApi(cards, [rojo]);
    render(<DashboardPage />);
    expect(await screen.findByText('12')).toBeInTheDocument();
    expect(screen.getByText('Socios activos')).toBeInTheDocument();
    expect(screen.getByText('Membresías vencidas / morosos')).toBeInTheDocument();
    expect(screen.getByText('Ventas del mes').nextElementSibling).toHaveTextContent('RD$45,200.00');
    expect(screen.getByText('Check-ins del día').nextElementSibling).toHaveTextContent('27');
  });

  it('HU-10 E05 al tocar la tarjeta de morosos filtra el listado en Rojo', async () => {
    const spy = mockApi(cards, [rojo, { ...rojo, id: 2, fullName: 'Ana Verde', status: 'VERDE', statusLabel: 'Vigente' }]);
    render(<DashboardPage />);
    expect(await screen.findByText('Ana Verde')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Membresías vencidas / morosos' }));
    await waitFor(() => expect(screen.queryByText('Ana Verde')).not.toBeInTheDocument());
    expect(screen.getByText('Carla Roja')).toBeInTheDocument();
    expect(screen.getByLabelText('Estado')).toHaveValue('ROJO');
    expect(spy.mock.calls.some(([i]) => String(i).includes('status=ROJO'))).toBe(true);
  });

  it('HU-10 E06 gimnasio sin datos: tarjetas en 0, RD$0.00 y mensaje de socios vacío', async () => {
    mockApi({ activeMembers: 0, overdueMembers: 0, monthSalesCents: 0, todayCheckins: 0, totalMembers: 0 }, []);
    render(<DashboardPage />);
    expect(await screen.findByText('Aún no tienes socios registrados')).toBeInTheDocument();
    expect(screen.getByText('Ventas del mes').nextElementSibling).toHaveTextContent('RD$0.00');
    expect(screen.getByText('Check-ins del día').nextElementSibling).toHaveTextContent('0');
  });
});
