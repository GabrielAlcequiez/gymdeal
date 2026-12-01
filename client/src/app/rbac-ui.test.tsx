import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../shared/auth.tsx';
import { App } from './App.tsx';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const me = (role: 'OWNER' | 'RECEPCION') => ({
  userId: 2,
  name: 'Ana',
  email: 'ana@gym.com',
  role,
  gymId: 1,
  gymName: 'Power Gym',
  mustChangePassword: false,
});
const member = { id: 1, fullName: 'José Pérez', document: '001-0000000-0', email: 'j@m.com', phone: '809-555-1234', checkinCode: 'ABC234', status: 'VERDE', statusLabel: 'Vigente', expiresOn: '2027-01-01', planName: 'Mensual' };
const payment = { id: 1, memberName: 'José Pérez', planName: 'Mensual', amountCents: 150000, method: 'EFECTIVO', reference: null, createdAt: '2026-12-02T14:00:00Z', createdByName: 'Ana', expiresAfter: '2027-01-01', status: 'ACTIVO', voidedAt: null, voidedByName: null, voidReason: null };

function mockApi(role: 'OWNER' | 'RECEPCION') {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = new URL(String(input)).pathname;
    if (path === '/api/auth/me') return json(me(role));
    if (path === '/api/members') return json({ members: [member] });
    if (path === '/api/payments') return json({ payments: [payment] });
    if (path === '/api/shifts/current') return json({ shift: null });
    if (path === '/api/plans') return json({ plans: [] });
    return json({});
  });
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );

beforeEach(() => localStorage.setItem('gymdeal.token', 'test-token'));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('permisos en la interfaz', () => {
  it('HU-02 E09 la recepción no ve acciones prohibidas: ni menú de dueño, ni anular, ni ajustar vencimiento', async () => {
    mockApi('RECEPCION');
    const view = renderAt('/socios');
    await screen.findByText('José Pérez');
    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));
    for (const allowed of ['Socios', 'Cobros', 'Check-in', 'Mi turno', 'Historial']) {
      expect(nav.getByRole('link', { name: allowed })).toBeInTheDocument();
    }
    for (const hidden of ['Dashboard', 'Planes', 'Equipo', 'Ingresos']) {
      expect(nav.queryByRole('link', { name: hidden })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Ajustar vencimiento' })).not.toBeInTheDocument();
    view.unmount();

    renderAt('/pagos');
    await screen.findByText('José Pérez');
    expect(screen.queryByRole('button', { name: 'Anular' })).not.toBeInTheDocument();
  });

  it('el dueño sí ve su menú completo y las acciones de corrección', async () => {
    mockApi('OWNER');
    const view = renderAt('/socios');
    await screen.findByText('José Pérez');
    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));
    for (const link of ['Dashboard', 'Planes', 'Equipo', 'Ingresos']) {
      expect(nav.getByRole('link', { name: link })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Ajustar vencimiento' })).toBeInTheDocument();
    view.unmount();

    renderAt('/pagos');
    expect(await screen.findByRole('button', { name: 'Anular' })).toBeInTheDocument();
  });

  it('una ruta exclusiva del dueño redirige a la recepción a su pantalla de trabajo', async () => {
    mockApi('RECEPCION');
    renderAt('/planes');
    expect(await screen.findByLabelText('Documento o código del socio')).toBeInTheDocument(); // /checkin
    expect(screen.queryByRole('heading', { name: 'Nuevo plan' })).not.toBeInTheDocument();
  });
});
