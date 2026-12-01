import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.ts';
import { useAuth } from '../../shared/auth.tsx';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, ErrorAlert, Field } from '../../shared/ui.tsx';

/** Cambio de contraseña; obligatorio en el primer ingreso con contraseña temporal. */
export function ChangePasswordPage() {
  const { me, refresh } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const submit = useAction(async () => {
    await api('/auth/change-password', { body: form });
    await refresh();
    navigate('/', { replace: true });
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit.run();
  };
  const f = submit.fields;
  return (
    <Card title="Cambiar contraseña" className="auth-box">
      {me?.mustChangePassword && (
        <Alert kind="warning">Ingresaste con una contraseña temporal. Crea una nueva para continuar.</Alert>
      )}
      <form onSubmit={onSubmit} noValidate>
        <ErrorAlert error={submit.error && Object.keys(f).length === 0 ? submit.error : null} />
        <Field
          label="Contraseña actual"
          name="currentPassword"
          type="password"
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
          error={f.currentPassword}
          autoComplete="current-password"
        />
        <Field
          label="Nueva contraseña"
          name="newPassword"
          type="password"
          value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          error={f.newPassword}
          autoComplete="new-password"
          hint="Mínimo 8 caracteres, una mayúscula y un número"
        />
        <Button type="submit" loading={submit.loading}>
          Guardar contraseña
        </Button>
      </form>
    </Card>
  );
}
