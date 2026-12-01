import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { PaymentsPage } from './PaymentsPage.tsx';

const plan = { id: 5, name: 'Mensualidad', durationDays: 30, priceCents: 150000 };
const member = { id: 9, fullName: 'Juan Pérez', document: '001-0000000-0', checkinCode: 'ABC234', status: 'ROJO', statusLabel: 'Sin membresía activa' };
const shift = { id: 1, userId: 2, userName: 'Ana', openedAt: '2026-12-02T14:00:00.000Z', closedAt: null };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Responde según la ruta; `onPayment` decide la respuesta del POST /payments. */
function mockApi(opts: { shift: unknown; onPayment?: () => Promise<Response> | Response }) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/shifts/current') return json({ shift: opts.shift });
    if (url.pathname === '/api/plans') return json({ plans: [plan] });
    if (url.pathname === '/api/members/9') return json(member);
    if (url.pathname === '/api/payments' && method === 'POST') return opts.onPayment!();
    if (url.pathname === '/api/payments') return json({ payments: [] });
    return json({ members: [] });
  });
}

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/cobros?memberId=9']}>
      <PaymentsPage />
    </MemoryRouter>,
  );

const payBody = {
  payment: { id: 1, planName: 'Mensualidad', amountCents: 150000, method: 'EFECTIVO', reference: null, createdAt: '2026-12-02T14:00:00Z', createdByName: 'Ana', expiresAfter: '2027-01-01', status: 'ACTIVO' },
  membership: { status: 'VERDE', expiresOn: '2027-01-01', label: 'Vigente' },
  receipt: { status: 'ENVIADO', error: null },
};

afterEach(() => vi.restoreAllMocks());

describe('PaymentsPage', () => {
  it('sin turno abierto ofrece "Iniciar turno" y no permite cobrar', async () => {
    mockApi({ shift: null });
    renderPage();
    expect(await screen.findByRole('button', { name: 'Iniciar turno' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar cobro' })).toBeDisabled();
  });

  it('el monto lo define el plan y es de solo lectura', async () => {
    mockApi({ shift });
    renderPage();
    await screen.findByText('Juan Pérez');
    await userEvent.setup().selectOptions(screen.getByLabelText('Plan'), '5');
    const amount = screen.getByLabelText('Monto (RD$)');
    expect(amount).toHaveValue('RD$1,500.00');
    expect(amount).toHaveAttribute('readonly');
  });

  it('el campo de referencia aparece solo en transferencias y limita a 50 caracteres', async () => {
    mockApi({ shift });
    renderPage();
    await screen.findByText('Juan Pérez');
    expect(screen.queryByLabelText(/Referencia/)).not.toBeInTheDocument();
    await userEvent.setup().selectOptions(screen.getByLabelText('Método de pago'), 'TRANSFERENCIA');
    expect(screen.getByLabelText(/Referencia/)).toHaveAttribute('maxlength', '50');
  });

  it('un doble clic envía un solo cobro (botón deshabilitado + misma clave de idempotencia)', async () => {
    let release!: (r: Response) => void;
    const pending = new Promise<Response>((r) => (release = r));
    const spy = mockApi({ shift, onPayment: () => pending });
    renderPage();
    await screen.findByText('Juan Pérez');
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText('Plan'), '5');
    const button = screen.getByRole('button', { name: 'Confirmar cobro' });
    await u.click(button);
    await u.click(screen.getByRole('button', { name: /Procesando/ }));
    expect(screen.getByRole('button', { name: /Procesando/ })).toBeDisabled();
    release(json(payBody, 201));
    await screen.findByText('Cobro registrado');
    const posts = spy.mock.calls.filter(([, init]) => init?.method === 'POST' && String(init?.body).includes('"planId"'));
    expect(posts).toHaveLength(1);
    expect((posts[0][1]!.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
  });

  it('si el comprobante falla, avisa sin bloquear: el cobro figura como exitoso', async () => {
    mockApi({ shift, onPayment: () => json({ ...payBody, receipt: { status: 'FALLIDO', error: 'Servicio de correo no disponible' } }, 201) });
    renderPage();
    await screen.findByText('Juan Pérez');
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText('Plan'), '5');
    await u.click(screen.getByRole('button', { name: 'Confirmar cobro' }));
    await waitFor(() => expect(screen.getByText('Cobro registrado')).toBeInTheDocument());
    expect(screen.getByText(/el comprobante no pudo enviarse/)).toBeInTheDocument();
  });
});
