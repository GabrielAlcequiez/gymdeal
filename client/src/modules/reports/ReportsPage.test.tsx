import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReportsPage } from './ReportsPage.tsx';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const payment = { id: 1, createdAt: '2026-12-02T14:00:00.000Z', memberName: 'Juan Pérez', planName: 'Mensual', amountCents: 150000, method: 'EFECTIVO', reference: null, createdByName: 'Ana' };

function mockApi(report: unknown) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/users') return json({ users: [{ id: 2, name: 'Ana' }] });
    if (url.pathname === '/api/shifts') return json({ shifts: [{ id: 7, userName: 'Ana', openedAt: '2026-12-02T13:00:00.000Z', closedAt: null }] });
    return json(report);
  });
}

afterEach(() => vi.restoreAllMocks());

describe('ReportsPage', () => {
  it('muestra los totales de efectivo, transferencia y general', async () => {
    mockApi({ payments: [payment], totals: { cashCents: 150000, transferCents: 80000, totalCents: 230000, count: 2 } });
    render(<ReportsPage />);
    expect(await screen.findByText('Juan Pérez')).toBeInTheDocument();
    expect(screen.getByText('Total efectivo').nextElementSibling).toHaveTextContent('RD$1,500.00');
    expect(screen.getByText('Total transferencia').nextElementSibling).toHaveTextContent('RD$800.00');
    expect(screen.getByText('Total general').nextElementSibling).toHaveTextContent('RD$2,300.00');
  });

  it('HU-07 E06 sin pagos informa que no hay registros y muestra RD$0', async () => {
    mockApi({ payments: [], totals: { cashCents: 0, transferCents: 0, totalCents: 0, count: 0 } });
    render(<ReportsPage />);
    expect(await screen.findByText(/No hay registros/)).toBeInTheDocument();
    expect(screen.getByText('Total general').nextElementSibling).toHaveTextContent('RD$0.00');
  });

  it('al elegir un método o un turno vuelve a consultar con esos filtros', async () => {
    const spy = mockApi({ payments: [], totals: { cashCents: 0, transferCents: 0, totalCents: 0, count: 0 } });
    render(<ReportsPage />);
    await screen.findByText(/No hay registros/);
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText('Método de pago'), 'TRANSFERENCIA');
    await within(screen.getByLabelText('Turno')).findByText(/Ana · /);
    await u.selectOptions(screen.getByLabelText('Turno'), '7');
    const urls = spy.mock.calls.map(([i]) => new URL(String(i)).search);
    expect(urls.some((s) => s.includes('method=TRANSFERENCIA'))).toBe(true);
    expect(urls.some((s) => s.includes('shiftId=7'))).toBe(true);
  });
});
