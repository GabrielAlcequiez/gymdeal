import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../shared/api.ts';
import { dateLabel, dateTimeLabel, money } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, Empty, ErrorAlert, Field, LightBadge, Select } from '../../shared/ui.tsx';
import type { Light } from '../../shared/ui.tsx';
import { ShiftBar, useCurrentShift } from '../shifts/index.tsx';

interface MemberHit {
  id: number;
  fullName: string;
  document: string;
  checkinCode: string;
  status: Light;
  statusLabel: string;
}
interface Plan {
  id: number;
  name: string;
  durationDays: number;
  priceCents: number;
}
interface Payment {
  id: number;
  planName: string;
  amountCents: number;
  method: string;
  reference: string | null;
  createdAt: string;
  createdByName: string;
  expiresAfter: string;
  status: 'ACTIVO' | 'ANULADO';
}
interface PayResponse {
  payment: Payment;
  membership: { status: Light; expiresOn: string; label: string };
  receipt: { status: 'ENVIADO' | 'FALLIDO'; error: string | null };
}

const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random()}`;

/** Registro de cobros (dueño y recepción). */
export function PaymentsPage() {
  const [params] = useSearchParams();
  const shiftState = useCurrentShift();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<MemberHit[]>([]);
  const [member, setMember] = useState<MemberHit | null>(null);
  const [planId, setPlanId] = useState('');
  const [method, setMethod] = useState<'EFECTIVO' | 'TRANSFERENCIA'>('EFECTIVO');
  const [reference, setReference] = useState('');
  const [result, setResult] = useState<PayResponse | null>(null);
  const [history, setHistory] = useState<Payment[]>([]);
  // una clave por intento de cobro: los reintentos/doble clic reutilizan la misma
  const idemKey = useRef(newKey());

  useEffect(() => {
    void api<{ plans: Plan[] }>('/plans').then((r) => setPlans(r.plans));
  }, []);

  // preselección desde otras pantallas: /cobros?memberId=7
  const preselect = params.get('memberId');
  useEffect(() => {
    if (!preselect) return;
    void api<MemberHit>(`/members/${preselect}`).then(setMember).catch(() => undefined);
  }, [preselect]);

  useEffect(() => {
    if (!q.trim()) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      void api<{ members: MemberHit[] }>('/members', { query: { q } }).then((r) => setHits(r.members.slice(0, 6)));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const loadHistory = useCallback(async (id: number) => {
    setHistory((await api<{ payments: Payment[] }>('/payments', { query: { memberId: id, limit: 10 } })).payments);
  }, []);
  useEffect(() => {
    if (member) void loadHistory(member.id);
    else setHistory([]);
  }, [member, loadHistory]);

  const submit = useAction(async () => {
    const res = await api<PayResponse>('/payments', {
      body: { memberId: member?.id ?? '', planId, method, reference: method === 'TRANSFERENCIA' ? reference : undefined },
      headers: { 'Idempotency-Key': idemKey.current },
    });
    setResult(res);
    idemKey.current = newKey(); // próximo cobro = clave nueva
    setPlanId('');
    setReference('');
    if (member) await loadHistory(member.id);
  });

  const plan = plans.find((p) => String(p.id) === planId);
  const noShift = shiftState.shift === null;
  const f = submit.fields;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    void submit.run();
  };

  return (
    <div className="stack">
      <ShiftBar state={shiftState} />

      {result && (
        <Alert kind="success">
          <strong>Cobro registrado</strong> · {money(result.payment.amountCents)} · {result.payment.planName}. Nueva vigencia hasta el{' '}
          <strong>{dateLabel(result.membership.expiresOn)}</strong> (23:59) <LightBadge status={result.membership.status} />
        </Alert>
      )}
      {result?.receipt.status === 'FALLIDO' && (
        <Alert kind="warning">El cobro se registró correctamente, pero el comprobante no pudo enviarse por correo: {result.receipt.error}</Alert>
      )}

      <Card title="Nuevo cobro">
        <form onSubmit={onSubmit} noValidate>
          <ErrorAlert error={submit.error && Object.keys(f).length === 0 ? submit.error : null} />

          {member ? (
            <div className="row spread" style={{ marginBottom: '0.85rem' }}>
              <div>
                <strong>{member.fullName}</strong> <LightBadge status={member.status} /> <small className="muted">{member.statusLabel}</small>
                <div className="muted">
                  {member.document} · código {member.checkinCode}
                </div>
              </div>
              <Button type="button" variant="secondary" onClick={() => setMember(null)}>
                Cambiar socio
              </Button>
            </div>
          ) : (
            <div>
              <Field label="Socio" name="member" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, documento o código" error={f.memberId} autoComplete="off" />
              {hits.length > 0 && (
                <ul className="stack" style={{ listStyle: 'none', padding: 0, marginTop: '-0.5rem' }}>
                  {hits.map((h) => (
                    <li key={h.id}>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setMember(h);
                          setQ('');
                        }}
                      >
                        {h.fullName} · {h.document}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="form-grid">
            <Select label="Plan" name="planId" value={planId} onChange={(e) => setPlanId(e.target.value)} error={f.planId}>
              <option value="">Selecciona un plan…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.durationDays} días
                </option>
              ))}
            </Select>
            <Field label="Monto (RD$)" name="amount" value={plan ? money(plan.priceCents) : ''} readOnly hint="Lo define el plan; no se puede editar" />
            <Select label="Método de pago" name="method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)} error={f.method}>
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </Select>
            {method === 'TRANSFERENCIA' && (
              <Field
                label="Referencia / banco de origen"
                name="reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={50}
                error={f.reference}
                hint="Máximo 50 caracteres"
              />
            )}
          </div>
          <Button type="submit" loading={submit.loading} disabled={noShift || shiftState.shift === undefined}>
            Confirmar cobro
          </Button>
        </form>
      </Card>

      {member && (
        <Card title={`Últimos pagos de ${member.fullName}`}>
          {history.length === 0 ? (
            <Empty>Sin pagos registrados.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Plan</th>
                    <th className="num">Monto</th>
                    <th>Método</th>
                    <th>Cobró</th>
                    <th>Vigencia hasta</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((p) => (
                    <tr key={p.id} className={p.status === 'ANULADO' ? 'voided' : ''}>
                      <td>{dateTimeLabel(p.createdAt)}</td>
                      <td>{p.planName}</td>
                      <td className="num">{money(p.amountCents)}</td>
                      <td>{p.method === 'EFECTIVO' ? 'Efectivo' : `Transferencia${p.reference ? ` · ${p.reference}` : ''}`}</td>
                      <td>{p.createdByName}</td>
                      <td>{dateLabel(p.expiresAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
