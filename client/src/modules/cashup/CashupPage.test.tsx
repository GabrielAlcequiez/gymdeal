import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CashupPage } from './CashupPage.tsx';

const auth = vi.hoisted(() => ({ role: 'RECEPCION' as 'OWNER' | 'RECEPCION' }));
vi.mock('../../shared/auth.tsx', () => ({ useAuth: () => ({ me: { role: auth.role, name: 'X' } }) }));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const shift = { id: 3, userId: 2, userName: 'Ana', openedAt: '2026-12-02T13:00:00.000Z', closedAt: null };
const ownerClosing = { shiftId: 1, userName: 'Ana', openedAt: '2026-12-01T13:00:00Z', closedAt: '2026-12-01T21:00:00Z', declaredCents: 485000, expectedCents: 500000, differenceCents: -15000, status: 'FALTANTE', note: 'Vuelto de más' };
const staffClosing = { shiftId: 1, openedAt: '2026-12-01T13:00:00Z', closedAt: '2026-12-01T21:00:00Z', declaredCents: 485000 };

function mockApi(o: { shift: unknown; closings: unknown[]; onClose?: () => Response }) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/shifts/current') return json({ shift: o.shift });
    if (url.pathname === '/api/closings') return json({ closings: o.closings });
    if (init?.method === 'POST') return o.onClose!();
    return json({});
  });
}

afterEach(() => vi.restoreAllMocks());

describe('CashupPage', () => {
  it('la recepción no ve lo esperado ni la diferencia en sus cierres', async () => {
    auth.role = 'RECEPCION';
    mockApi({ shift: null, closings: [staffClosing] });
    render(<CashupPage />);
    expect(await screen.findByText('RD$4,850.00')).toBeInTheDocument();
    expect(screen.queryByText('Esperado')).not.toBeInTheDocument();
    expect(screen.queryByText('Diferencia')).not.toBeInTheDocument();
    expect(screen.queryByText('Faltante')).not.toBeInTheDocument();
  });

  it('el dueño ve esperado, diferencia con estado y la nota', async () => {
    auth.role = 'OWNER';
    mockApi({ shift: null, closings: [ownerClosing] });
    render(<CashupPage />);
    expect(await screen.findByText('Faltante')).toBeInTheDocument();
    expect(screen.getByText('Esperado')).toBeInTheDocument();
    expect(screen.getByText('RD$5,000.00')).toBeInTheDocument();
    expect(screen.getByText('Vuelto de más')).toBeInTheDocument();
  });

  it('un monto negativo o vacío muestra el error del campo y deja el turno abierto', async () => {
    auth.role = 'RECEPCION';
    mockApi({
      shift,
      closings: [],
      onClose: () => json({ error: { code: 'VALIDATION', message: 'Datos inválidos', fields: { declaredCash: 'Ingresa un monto válido mayor o igual a cero' } } }, 400),
    });
    render(<CashupPage />);
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText('Efectivo contado (RD$)'), '-100');
    await u.click(screen.getByRole('button', { name: 'Cerrar turno' }));
    expect(await screen.findByText(/mayor o igual a cero/)).toBeInTheDocument();
    expect(screen.getByLabelText('Efectivo contado (RD$)')).toHaveValue('-100');
  });

  it('al cerrar, la recepción solo ve lo que declaró', async () => {
    auth.role = 'RECEPCION';
    mockApi({ shift, closings: [], onClose: () => json(staffClosing) });
    render(<CashupPage />);
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText('Efectivo contado (RD$)'), '4850');
    await u.click(screen.getByRole('button', { name: 'Cerrar turno' }));
    expect(await screen.findByText(/Turno cerrado/)).toHaveTextContent('RD$4,850.00');
    expect(screen.queryByText(/Esperado/)).not.toBeInTheDocument();
  });
});
