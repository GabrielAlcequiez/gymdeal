import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../shared/api.ts';
import { useAuth } from '../../shared/auth.tsx';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, ErrorAlert, Field } from '../../shared/ui.tsx';

export function LoginPage() {
  const { me, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [resent, setResent] = useState(false);

  const login = useAction(async () => {
    const res = await api<{ token: string }>('/auth/login', { body: form });
    const user = await signIn(res.token);
    const from = (location.state as { from?: string } | null)?.from;
    navigate(user.mustChangePassword ? '/cambiar-contrasena' : (from ?? '/'), { replace: true });
  });
  const resend = useAction(async () => {
    await api('/auth/resend-verification', { body: { email: form.email } });
    setResent(true);
  });

  if (me && !me.mustChangePassword) return <Navigate to="/" replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setResent(false);
    void login.run();
  };
  const unverified = login.error?.code === 'EMAIL_NOT_VERIFIED';
  return (
    <Card title="Iniciar sesión" className="auth-box">
      <form onSubmit={onSubmit} noValidate>
        <ErrorAlert error={login.error} />
        {unverified && (
          <div className="row" style={{ marginBottom: '1rem' }}>
            <Button type="button" variant="secondary" onClick={() => void resend.run()} loading={resend.loading}>
              Reenviar enlace de verificación
            </Button>
          </div>
        )}
        {resent && <Alert kind="info">Enviamos un nuevo enlace a tu correo.</Alert>}
        <Field
          label="Correo electrónico"
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={login.fields.email}
          autoComplete="username"
        />
        <Field
          label="Contraseña"
          name="password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={login.fields.password}
          autoComplete="current-password"
        />
        <Button type="submit" loading={login.loading}>
          Entrar
        </Button>
      </form>
      <p className="muted">
        ¿Aún no tienes cuenta? <Link to="/registro">Registra tu gimnasio</Link>
      </p>
    </Card>
  );
}
