import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../shared/api.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, ErrorAlert, Field } from '../../shared/ui.tsx';

const empty = { gymName: '', fullName: '', email: '', phone: '', password: '' };

export function RegisterPage() {
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const submit = useAction(async () => {
    await api('/auth/register', { body: form });
    setDone(form.email.trim());
  });
  const resend = useAction(async () => {
    await api('/auth/resend-verification', { body: { email: done } });
    setResent(true);
  });
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  if (done) {
    return (
      <Card title="¡Cuenta creada!" className="auth-box">
        <Alert kind="success">Registramos tu gimnasio. Solo falta confirmar tu correo.</Alert>
        <p>
          Enviamos un enlace a <strong>{done}</strong>. Ábrelo para activar tu cuenta (vence en 24 horas).
        </p>
        {resent && <Alert kind="info">Enviamos un nuevo enlace. El anterior dejó de ser válido.</Alert>}
        <ErrorAlert error={resend.error} />
        <div className="row">
          <Button variant="secondary" onClick={() => void resend.run()} loading={resend.loading}>
            Reenviar enlace
          </Button>
          <Link to="/login">Ir a iniciar sesión</Link>
        </div>
        <p className="muted">
          <small>
            Entorno de desarrollo: revisa el correo en la <Link to="/dev/bandeja">bandeja de desarrollo</Link>.
          </small>
        </p>
      </Card>
    );
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit.run();
  };
  const f = submit.fields;
  return (
    <Card title="Registra tu gimnasio" className="auth-box">
      <form onSubmit={onSubmit} noValidate>
        <ErrorAlert error={submit.error && Object.keys(f).length === 0 ? submit.error : null} />
        <Field label="Nombre del gimnasio" name="gymName" value={form.gymName} onChange={set('gymName')} error={f.gymName} autoComplete="organization" />
        <Field label="Nombre completo" name="fullName" value={form.fullName} onChange={set('fullName')} error={f.fullName} autoComplete="name" />
        <Field label="Correo electrónico" name="email" type="email" value={form.email} onChange={set('email')} error={f.email} autoComplete="email" />
        <Field label="Teléfono" name="phone" type="tel" value={form.phone} onChange={set('phone')} error={f.phone} autoComplete="tel" hint="Ej. 809-555-1234" />
        <Field
          label="Contraseña"
          name="password"
          type="password"
          value={form.password}
          onChange={set('password')}
          error={f.password}
          autoComplete="new-password"
          hint="Mínimo 8 caracteres, una mayúscula y un número"
        />
        <Button type="submit" loading={submit.loading}>
          Crear cuenta
        </Button>
      </form>
      <p className="muted">
        ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
      </p>
    </Card>
  );
}
