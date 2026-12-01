import { Fragment, useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../shared/api.ts';
import { useAuth } from '../../shared/auth.tsx';
import { dateLabel, dateTimeLabel, money } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, Empty, ErrorAlert, Field } from '../../shared/ui.tsx';

export interface PaymentRow {
  id: number;
  memberName: string;
  planName: string;
  amountCents: number;
  method: 'EFECTIVO' | 'TRANSFERENCIA';
  reference: string | null;
  createdAt: string;
  createdByName: string;
  expiresAfter: string;
  status: 'ACTIVO' | 'ANULADO';
  voidedAt: string | null;
  voidedByName: string | null;
  voidReason: string | null;
}

/**
 * Historial de pagos. Todos los usuarios lo consultan; anular es exclusivo del
 * dueño, así que la recepción ni siquiera ve el botón (el backend además responde 403).
 */
export function PaymentHistoryPage() {
  const { me } = useAuth();
  const isOwner = me?.role === 'OWNER';
  const [payments, setPayments] = useState<PaymentRow[] | null>(null);
  const [filter, setFilter] = useState('');
  const [voiding, setVoiding] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPayments((await api<{ payments: PaymentRow[] }>('/payments', { query: { limit: 100 } })).payments);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const doVoid = useAction(async (id: number) => {
    await api(`/payments/${id}/void`, { body: { reason } });
    setDone('Pago anulado. La vigencia del socio se recalculó.');
    setVoiding(null);
    setReason('');
    await load();
  });

  const onSubmit = (e: FormEvent, id: number) => {
    e.preventDefault();
    setDone(null);
    void doVoid.run(id);
  };

  const rows = (payments ?? []).filter((p) => p.memberName.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <Card title="Historial de pagos">
      {done && <Alert kind="success">{done}</Alert>}
      <div style={{ maxWidth: 320 }}>
        <Field label="Filtrar por socio" name="filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      {payments?.length === 0 && <Empty>Aún no hay pagos registrados.</Empty>}
      {payments && payments.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Socio</th>
                <th>Plan</th>
                <th className="num">Monto</th>
                <th>Método</th>
                <th>Cobró</th>
                <th>Vigencia hasta</th>
                <th>Estado</th>
                {isOwner && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <Fragment key={p.id}>
                  <tr className={p.status === 'ANULADO' ? 'voided' : ''}>
                    <td>{dateTimeLabel(p.createdAt)}</td>
                    <td>{p.memberName}</td>
                    <td>{p.planName}</td>
                    <td className="num">{money(p.amountCents)}</td>
                    <td>{p.method === 'EFECTIVO' ? 'Efectivo' : `Transferencia${p.reference ? ` · ${p.reference}` : ''}`}</td>
                    <td>{p.createdByName}</td>
                    <td>{dateLabel(p.expiresAfter)}</td>
                    <td>
                      <span className={`badge ${p.status === 'ANULADO' ? 'badge-rojo' : 'badge-verde'}`}>
                        {p.status === 'ANULADO' ? 'Anulado' : 'Válido'}
                      </span>
                    </td>
                    {isOwner && (
                      <td className="num">
                        {p.status === 'ACTIVO' && (
                          <Button variant="secondary" onClick={() => { setVoiding(p.id); setReason(''); doVoid.reset(); }}>
                            Anular
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                  {p.status === 'ANULADO' && (
                    <tr>
                      <td colSpan={isOwner ? 9 : 8} className="muted">
                        Anulado por <strong>{p.voidedByName}</strong> el {dateTimeLabel(p.voidedAt)} · Motivo: {p.voidReason}
                      </td>
                    </tr>
                  )}
                  {isOwner && voiding === p.id && (
                    <tr>
                      <td colSpan={9}>
                        <form onSubmit={(e) => onSubmit(e, p.id)} noValidate>
                          <ErrorAlert error={doVoid.error && !doVoid.fields.reason ? doVoid.error : null} />
                          <Field
                            label={`Motivo de la anulación (${p.memberName} · ${money(p.amountCents)})`}
                            name="reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            error={doVoid.fields.reason}
                            hint="Obligatorio, mínimo 10 caracteres. Quedará registrado en la auditoría."
                          />
                          <div className="row">
                            <Button type="submit" variant="danger" loading={doVoid.loading}>
                              Confirmar anulación
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => setVoiding(null)}>
                              Cancelar
                            </Button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
