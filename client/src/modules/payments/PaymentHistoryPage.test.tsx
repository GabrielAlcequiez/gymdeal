import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentHistoryPage } from './PaymentHistoryPage.tsx';

const auth = vi.hoisted(() => ({ role: 'OWNER' as 'OWNER' | 'RECEPCION' }));
vi.mock('../../shared/auth.tsx', () => ({ useAuth: () => ({ me: { role: auth.role, name: 'X' } }) }));

const base = {
  memberName: 'Juan Pérez',
  planName: 'Mensualidad',
  amountCents: 150000,
  method: 'EFECTIVO',
  reference: null,
  createdAt: '2026-12-02T14:00:00.000Z',
  createdByName: 'Ana',
  expiresAfter: '2027-01-01',
  voidedAt: null,
  voidedByName: null,
  voidReason: null,
};
const active = { ...base, id: 1, status: 'ACTIVO' };
const voided = {
  ...base,
  id: 2,
  status: 'ANULADO',
  voidedAt: '2026-12-02T15:00:00.000Z',
  voidedByName: 'Dueño Uno',
  voidReason: 'Duplicado por error de digitación',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.restoreAllMocks());

describe('PaymentHistoryPage', () => {
  it('HU-06 E05 la recepción no ve los botones de anular', async () => {
    auth.role = 'RECEPCION';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ payments: [active, voided] }));
    render(<PaymentHistoryPage />);
    expect(await screen.findAllByText('Juan Pérez')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Anular' })).not.toBeInTheDocument();
  });

  it('HU-06 E06 un pago anulado se distingue y muestra quién, cuándo y por qué, sin opción de volver a anular', async () => {
    auth.role = 'OWNER';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ payments: [active, voided] }));
    render(<PaymentHistoryPage />);
    await screen.findByText('Anulado');
    expect(screen.getByText(/Anulado por/)).toHaveTextContent('Dueño Uno');
    expect(screen.getByText(/Motivo: Duplicado por error de digitación/)).toBeInTheDocument();
    // solo el pago válido ofrece "Anular"
    expect(screen.getAllByRole('button', { name: 'Anular' })).toHaveLength(1);
  });

  it('el dueño anula con motivo; un motivo corto muestra el error del campo', async () => {
    auth.role = 'OWNER';
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(json({ payments: [active] }));
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: 'VALIDATION', message: 'Datos inválidos', fields: { reason: 'El motivo debe ser descriptivo (mínimo 10 caracteres)' } } }, 400),
    );
    render(<PaymentHistoryPage />);
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Anular' }));
    await u.type(screen.getByLabelText(/Motivo de la anulación/), 'corto');
    await u.click(screen.getByRole('button', { name: 'Confirmar anulación' }));
    expect(await screen.findByText(/mínimo 10 caracteres/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Motivo de la anulación/)).toHaveValue('corto');
  });
});
