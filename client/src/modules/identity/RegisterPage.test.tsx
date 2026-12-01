import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { RegisterPage } from './RegisterPage.tsx';

function fillValid() {
  const u = userEvent.setup();
  return (async () => {
    await u.type(screen.getByLabelText('Nombre del gimnasio'), 'Power Gym');
    await u.type(screen.getByLabelText('Nombre completo'), 'Juan Pérez');
    await u.type(screen.getByLabelText('Correo electrónico'), 'juan@gym.com');
    await u.type(screen.getByLabelText('Teléfono'), '809-555-1234');
    await u.type(screen.getByLabelText('Contraseña'), 'Segura123');
    return u;
  })();
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );

afterEach(() => vi.restoreAllMocks());

describe('RegisterPage', () => {
  it('muestra el error de cada campo que devuelve la API y conserva lo escrito', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 'EMAIL_IN_USE', message: 'El correo ya está en uso.', fields: { email: 'El correo ya está en uso.' } } }),
        { status: 409 },
      ),
    );
    renderPage();
    const u = await fillValid();
    await u.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByText('El correo ya está en uso.')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('juan@gym.com');
    expect(screen.getByLabelText('Nombre del gimnasio')).toHaveValue('Power Gym');
  });

  it('ante un fallo de red muestra un mensaje claro y no borra el formulario', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    renderPage();
    const u = await fillValid();
    await u.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo conectar/);
    expect(screen.getByLabelText('Contraseña')).toHaveValue('Segura123');
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled();
  });

  it('al registrarse muestra la pantalla de éxito con el correo', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ email: 'juan@gym.com' }), { status: 201 }));
    renderPage();
    const u = await fillValid();
    await u.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await waitFor(() => expect(screen.getByText('¡Cuenta creada!')).toBeInTheDocument());
    expect(screen.getByText('juan@gym.com')).toBeInTheDocument();
  });
});
