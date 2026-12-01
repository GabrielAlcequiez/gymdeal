import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../shared/api.ts';
import { useAuth } from '../../shared/auth.tsx';
import { dateTimeLabel, money } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, Empty, ErrorAlert, Field } from '../../shared/ui.tsx';
import { ShiftBar, useCurrentShift } from '../shifts/index.tsx';

type CashStatus = 'CUADRADO' | 'FALTANTE' | 'SOBRANTE';

interface Closing {
  shiftId: number;
  userName?: string;
  openedAt: string;
  closedAt: string;
  declaredCents: number;
  // solo el dueño recibe estos campos
  expectedCents?: number;
  differenceCents?: number;
  status?: CashStatus;
  note?: string | null;
}

const statusBadge: Record<CashStatus, string> = { CUADRADO: 'badge-verde', FALTANTE: 'badge-rojo', SOBRANTE: 'badge-amarillo' };
const statusText: Record<CashStatus, string> = { CUADRADO: 'Cuadrado', FALTANTE: 'Faltante', SOBRANTE: 'Sobrante' };

const signed = (cents: number) => (cents > 0 ? `+${money(cents)}` : money(cents));

/** Cierre de turno: declarar el efectivo contado y consultar el historial de cierres. */
export function CashupPage() {
  const { me } = useAuth();
  const isOwner = me?.role === 'OWNER';
  const shiftState = useCurrentShift();
  const [declared, setDeclared] = useState('');
  const [note, setNote] = useState('');
  const [closings, setClosings] = useState<Closing[] | null>(null);
  const [result, setResult] = useState<Closing | null>(null);

  const loadClosings = useCallback(async () => {
    setClosings((await api<{ closings: Closing[] }>('/closings')).closings);
  }, []);
  useEffect(() => {
    void loadClosings();
  }, [loadClosings]);

  const close = useAction(async () => {
    const shift = shiftState.shift;
    if (!shift) return;
    const res = await api<Closing>(`/shifts/${shift.id}/close`, { body: { declaredCash: declared, note: note || undefined } });
    setResult(res);
    setDeclared('');
    setNote('');
    await Promise.all([shiftState.reload(), loadClosings()]);
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    void close.run();
  };
  const f = close.fields;

  return (
    <div className="stack">
      <ShiftBar state={shiftState} />

      {result && (
        <Alert kind="success">
          Turno cerrado. Efectivo declarado: <strong>{money(result.declaredCents)}</strong>.
          {isOwner && result.status && (
            <>
              {' '}
              Esperado {money(result.expectedCents ?? 0)} · <span className={`badge ${statusBadge[result.status]}`}>{statusText[result.status]}</span>{' '}
              {result.differenceCents ? signed(result.differenceCents) : ''}
            </>
          )}
        </Alert>
      )}

      {shiftState.shift && (
        <Card title="Cerrar mi turno">
          <p className="muted">Cuenta el efectivo físico que entregas y escríbelo. No incluyas transferencias.</p>
          <form onSubmit={onSubmit} noValidate>
            <ErrorAlert error={close.error && Object.keys(f).length === 0 ? close.error : null} />
            <div className="form-grid">
              <Field
                label="Efectivo contado (RD$)"
                name="declaredCash"
                inputMode="decimal"
                value={declared}
                onChange={(e) => setDeclared(e.target.value)}
                error={f.declaredCash}
                placeholder="0.00"
              />
              <Field label="Nota (opcional)" name="note" value={note} onChange={(e) => setNote(e.target.value)} error={f.note} maxLength={500} />
            </div>
            <Button type="submit" loading={close.loading}>
              Cerrar turno
            </Button>
          </form>
        </Card>
      )}

      <Card title={isOwner ? 'Cierres de turno' : 'Mis cierres'}>
        {closings?.length === 0 && <Empty>Aún no hay cierres registrados.</Empty>}
        {closings && closings.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cierre</th>
                  {isOwner && <th>Empleado</th>}
                  <th className="num">Declarado</th>
                  {isOwner && <th className="num">Esperado</th>}
                  {isOwner && <th>Diferencia</th>}
                  {isOwner && <th>Nota</th>}
                </tr>
              </thead>
              <tbody>
                {closings.map((c) => (
                  <tr key={c.shiftId}>
                    <td>{dateTimeLabel(c.closedAt)}</td>
                    {isOwner && <td>{c.userName}</td>}
                    <td className="num">{money(c.declaredCents)}</td>
                    {isOwner && <td className="num">{money(c.expectedCents ?? 0)}</td>}
                    {isOwner && (
                      <td>
                        {c.status && <span className={`badge ${statusBadge[c.status]}`}>{statusText[c.status]}</span>}{' '}
                        {c.differenceCents ? signed(c.differenceCents) : ''}
                      </td>
                    )}
                    {isOwner && <td>{c.note ?? ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
