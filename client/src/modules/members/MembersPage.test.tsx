import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MembersPage } from './MembersPage.tsx';

const auth = vi.hoisted(() => ({ role: 'RECEPCION' as 'OWNER' | 'RECEPCION' }));
vi.mock('../../shared/auth.tsx', () => ({ useAuth: () => ({ me: { role: auth.role, name: 'X' } }) }));

const member = {
  id: 1,
  fullName: 'José Pérez',
  document: '001-0000000-0',
  email: 'jose@mail.com',
  phone: '809-555-1234',
  checkinCode: 'ABC234',
  status: 'AMARILLO',
  statusLabel: 'Vence en 2 días',
  expiresOn: '2026-12-04',
  planName: 'Mensualidad',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.restoreAllMocks());

describe('MembersPage', () => {
  it('lista socios con plan, vencimiento y semáforo', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ members: [member] }));
    render(<MembersPage />);
    expect(await screen.findByText('José Pérez')).toBeInTheDocument();
    const table = within(screen.getByRole('table'));
    expect(table.getByText('Amarillo')).toBeInTheDocument();
    expect(table.getByText('Vence en 2 días')).toBeInTheDocument();
    expect(screen.getByText('04/12/2026')).toBeInTheDocument();
    expect(screen.getByText('ABC234')).toBeInTheDocument();
  });

  it('HU-04 E07 búsqueda sin resultados muestra el mensaje y un acceso directo para registrar', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ members: [] }));
    render(<MembersPage />);
    expect(await screen.findByText('No se encontraron socios')).toBeInTheDocument();
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Registrar nuevo socio' }));
    expect(screen.getByRole('heading', { name: 'Nuevo socio' })).toBeInTheDocument();
  });

  it('HU-04 E10 si falla el guardado no deja datos perdidos y permite reintentar', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(json({ members: [] })); // carga inicial
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')); // POST /members cae
    render(<MembersPage />);
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Registrar nuevo socio' }));
    await u.type(screen.getByLabelText('Nombre completo'), 'Luis Gómez');
    await u.type(screen.getByLabelText('Documento de identidad'), '001-1234567-8');
    await u.type(screen.getByLabelText('Correo'), 'luis@mail.com');
    await u.type(screen.getByLabelText('Teléfono'), '809-555-4321');
    await u.click(screen.getByRole('button', { name: 'Guardar socio' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo conectar/);
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Luis Gómez');
    expect(screen.getByLabelText('Teléfono')).toHaveValue('809-555-4321');
    expect(screen.getByRole('button', { name: 'Guardar socio' })).toBeEnabled();
  });

  it('solo el dueño ve "Ajustar vencimiento"; la recepción no', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ members: [member] }));
    auth.role = 'RECEPCION';
    const first = render(<MembersPage />);
    await screen.findByText('José Pérez');
    expect(screen.queryByRole('button', { name: 'Ajustar vencimiento' })).not.toBeInTheDocument();
    first.unmount();
    auth.role = 'OWNER';
    render(<MembersPage />);
    expect(await screen.findByRole('button', { name: 'Ajustar vencimiento' })).toBeInTheDocument();
  });

  it('un documento repetido muestra el perfil del socio existente', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(json({ members: [member] }));
    fetchMock.mockResolvedValueOnce(
      json(
        {
          error: {
            code: 'MEMBER_DUPLICATE',
            message: 'Ya existe un socio con ese documento en tu gimnasio.',
            fields: { document: 'Ya existe un socio con ese documento en tu gimnasio.' },
            existing: member,
          },
        },
        409,
      ),
    );
    render(<MembersPage />);
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Nuevo socio' }));
    await u.type(screen.getByLabelText('Nombre completo'), 'Otro');
    await u.type(screen.getByLabelText('Documento de identidad'), '001-0000000-0');
    await u.type(screen.getByLabelText('Correo'), 'otro@mail.com');
    await u.type(screen.getByLabelText('Teléfono'), '809-555-4321');
    await u.click(screen.getByRole('button', { name: 'Guardar socio' }));
    expect(await screen.findByText(/Ya existe el socio/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver perfil' })).toBeInTheDocument();
  });
});
