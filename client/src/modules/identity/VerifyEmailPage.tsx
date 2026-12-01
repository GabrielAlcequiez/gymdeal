import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../shared/api.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, ErrorAlert } from '../../shared/ui.tsx';

type State =
  | { kind: 'loading' }
  | { kind: 'ok' }
  | { kind: 'error'; message: string; email?: string; alreadyVerified?: boolean };

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [resent, setResent] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // el enlace es de un solo uso: no verificar dos veces (StrictMode)
    started.current = true;
    if (!token) {
      setState({ kind: 'error', message: 'El enlace de verificación está incompleto.' });
      return;
    }
    api('/auth/verify', { body: { token } })
      .then(() => setState({ kind: 'ok' }))
      .catch((e: unknown) => {
        const err = e instanceof ApiError ? e : null;
        setState({
          kind: 'error',
          message: err?.message ?? 'No se pudo verificar el enlace.',
          email: err?.extra.email as string | undefined,
          alreadyVerified: err?.extra.alreadyVerified as boolean | undefined,
        });
      });
  }, [token]);

  const resend = useAction(async () => {
    if (state.kind !== 'error' || !state.email) return;
    await api('/auth/resend-verification', { body: { email: state.email } });
    setResent(true);
  });

  return (
    <Card title="Confirmación de correo" className="auth-box">
      {state.kind === 'loading' && <p className="muted">Verificando tu enlace…</p>}
      {state.kind === 'ok' && (
        <>
          <Alert kind="success">¡Correo confirmado! Tu cuenta ya está activa.</Alert>
          <Link to="/login">Iniciar sesión</Link>
        </>
      )}
      {state.kind === 'error' && (
        <>
          <Alert kind="error">{state.message}</Alert>
          {resent && <Alert kind="info">Enviamos un nuevo enlace válido por 24 horas.</Alert>}
          <ErrorAlert error={resend.error} />
          <div className="row">
            {state.alreadyVerified ? (
              <Link to="/login">Tu cuenta ya está activa: inicia sesión</Link>
            ) : (
              state.email && (
                <Button variant="secondary" onClick={() => void resend.run()} loading={resend.loading}>
                  Enviarme un nuevo enlace
                </Button>
              )
            )}
          </div>
        </>
      )}
    </Card>
  );
}
