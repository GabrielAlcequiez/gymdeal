import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CheckinPage } from './CheckinPage.tsx';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const result = (over: object) => ({
  outcome: 'ALLOWED',
  status: 'VERDE',
  message: 'Acceso permitido',
  member: { id: 4, fullName: 'Ana Vigente', document: '001-5550000-1', planName: 'Mensualidad' },
  expiresOn: '2026-12-22',
  alreadyRegistered: false,
  canPay: false,
  ...over,
});
const renderPage = () =>
  render(
    <MemoryRouter>
      <CheckinPage />
    </MemoryRouter>,
  );

afterEach(() => vi.restoreAllMocks());

describe('CheckinPage', () => {
  it('Verde: muestra nombre, vencimiento y deja el campo listo para el siguiente', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(result({})));
    renderPage();
    const u = userEvent.setup();
    const field = screen.getByLabelText('Documento o código del socio');
    await u.type(field, 'ABC234{Enter}');
    expect(await screen.findByText('Ana Vigente')).toBeInTheDocument();
    expect(screen.getByText('VERDE · Pase')).toBeInTheDocument();
    expect(screen.getByText(/Vence: 22\/12\/2026/)).toBeInTheDocument();
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
  });

  it('HU-09 E07 con el campo vacío o solo espacios no consulta nada y mantiene el foco', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    renderPage();
    const u = userEvent.setup();
    const field = screen.getByLabelText('Documento o código del socio');
    await u.type(field, '   {Enter}');
    expect(spy).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa un documento o código válido');
    expect(field).toHaveFocus();
    await u.click(screen.getByRole('button', { name: 'Validar' }));
    expect(spy).not.toHaveBeenCalled();
  });

  it('HU-09 E06 socio inexistente: mensaje claro y el campo se limpia automáticamente', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ error: { code: 'MEMBER_NOT_FOUND', message: 'Socio no encontrado' } }, 404));
    renderPage();
    const u = userEvent.setup();
    const field = screen.getByLabelText('Documento o código del socio');
    await u.type(field, 'ZZZZZZ{Enter}');
    expect(await screen.findByText('Socio no encontrado')).toBeInTheDocument();
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
  });

  it('Rojo: muestra el atraso y el acceso directo para cobrar', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(result({ outcome: 'DENIED', status: 'ROJO', message: 'Membresía vencida: 5 días de atraso', canPay: true })),
    );
    renderPage();
    await userEvent.setup().type(screen.getByLabelText('Documento o código del socio'), 'ABC234{Enter}');
    expect(await screen.findByText('ROJO · Sin acceso')).toBeInTheDocument();
    expect(screen.getByText(/5 días de atraso/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cobrar ahora' })).toBeInTheDocument();
  });
});
