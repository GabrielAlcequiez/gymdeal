import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../shared/api.ts';
import { dateLabel } from '../../shared/format.ts';
import { Alert, Button, Card } from '../../shared/ui.tsx';
import type { Light } from '../../shared/ui.tsx';

interface CheckinResult {
  outcome: 'ALLOWED' | 'DENIED';
  status: Light;
  message: string;
  member: { id: number; fullName: string; document: string; planName: string | null };
  expiresOn: string | null;
  alreadyRegistered: boolean;
  canPay: boolean;
}

type Panel = { kind: 'result'; data: CheckinResult } | { kind: 'notfound'; message: string } | { kind: 'error'; message: string } | null;

const lightText: Record<Light, string> = { VERDE: 'VERDE · Pase', AMARILLO: 'AMARILLO · Por vencer', ROJO: 'ROJO · Sin acceso' };

/** Pantalla rápida de recepción: documento o código → semáforo al instante. */
export function CheckinPage() {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const refocus = () => setTimeout(() => input.current?.focus(), 0);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!value.trim()) {
      // entrada vacía: no se consulta nada, el foco se mantiene en el campo
      setHint('Ingresa un documento o código válido');
      setValue('');
      refocus();
      return;
    }
    setHint(null);
    setBusy(true);
    try {
      const data = await api<CheckinResult>('/checkin', { body: { value } });
      setPanel({ kind: 'result', data });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MEMBER_NOT_FOUND') setPanel({ kind: 'notfound', message: err.message });
      else setPanel({ kind: 'error', message: err instanceof ApiError ? err.message : 'No se pudo validar el acceso.' });
    } finally {
      setValue(''); // listo para atender al siguiente cliente en fila
      setBusy(false);
      refocus();
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 640, margin: '0 auto' }}>
      <Card title="Check-in">
        <form onSubmit={onSubmit} noValidate>
          <div className="field">
            <label htmlFor="checkin-value">Documento o código del socio</label>
            <input
              id="checkin-value"
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
              style={{ fontSize: '1.6rem', padding: '0.8rem' }}
              placeholder="Escanea o escribe y presiona Enter"
            />
            {hint && (
              <small className="error-text" role="alert">
                {hint}
              </small>
            )}
          </div>
          <Button type="submit" loading={busy}>
            Validar
          </Button>
        </form>
      </Card>

      {panel?.kind === 'error' && <Alert kind="error">{panel.message}</Alert>}

      {panel?.kind === 'notfound' && (
        <div className="light-panel neutral" role="status">
          <h2>{panel.message}</h2>
          <p>Verifica el documento o código e inténtalo de nuevo.</p>
        </div>
      )}

      {panel?.kind === 'result' && (
        <div className={`light-panel ${panel.data.status.toLowerCase()}`} role="status" aria-live="polite">
          <div style={{ fontWeight: 700, letterSpacing: '0.05em' }}>{lightText[panel.data.status]}</div>
          <h2>{panel.data.member.fullName}</h2>
          <p style={{ fontSize: '1.2rem', margin: '0.25rem 0' }}>{panel.data.message}</p>
          <p style={{ margin: 0, opacity: 0.9 }}>
            {panel.data.expiresOn ? `Vence: ${dateLabel(panel.data.expiresOn)}` : 'Sin membresía'}
            {panel.data.member.planName ? ` · ${panel.data.member.planName}` : ''}
          </p>
          {panel.data.canPay && (
            <div style={{ marginTop: '1rem' }}>
              <Button variant="secondary" onClick={() => navigate(`/cobros?memberId=${panel.data.member.id}`)}>
                Cobrar ahora
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
