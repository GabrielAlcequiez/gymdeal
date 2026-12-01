import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/api.ts';
import { dateTimeLabel, money } from '../../shared/format.ts';
import { Card, Empty, ErrorAlert, Field, Select } from '../../shared/ui.tsx';

interface Staff {
  id: number;
  name: string;
}
interface ShiftRow {
  id: number;
  userName: string;
  openedAt: string;
  closedAt: string | null;
}
interface IncomePayment {
  id: number;
  createdAt: string;
  memberName: string;
  planName: string;
  amountCents: number;
  method: 'EFECTIVO' | 'TRANSFERENCIA';
  reference: string | null;
  createdByName: string;
}
interface Report {
  payments: IncomePayment[];
  totals: { cashCents: number; transferCents: number; totalCents: number; count: number };
}

const todayLocal = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());

/** Reporte filtrable de ingresos (solo dueño): fechas, empleado, método de pago y turno. */
export function ReportsPage() {
  const [from, setFrom] = useState(todayLocal);
  const [to, setTo] = useState(todayLocal);
  const [userId, setUserId] = useState('');
  const [method, setMethod] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [staff, setStaff] = useState<Staff[]>([]);
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    void api<{ users: Staff[] }>('/users').then((r) => setStaff(r.users));
  }, []);

  // los turnos disponibles dependen del rango elegido
  useEffect(() => {
    if (!from || !to || from > to) return;
    void api<{ shifts: ShiftRow[] }>('/shifts', { query: { from, to } })
      .then((r) => setShifts(r.shifts))
      .catch(() => setShifts([]));
    setShiftId('');
  }, [from, to]);

  const load = useCallback(async () => {
    try {
      setError(null);
      // con un turno elegido se omiten las fechas: se ven todos los cobros de ese turno
      const range = shiftId ? {} : { from, to };
      setData(await api<Report>('/reports/income', { query: { ...range, userId, method, shiftId } }));
    } catch (e) {
      setError(e);
    }
  }, [from, to, userId, method, shiftId]);

  useEffect(() => {
    void load();
  }, [load]);

  const t = data?.totals;
  return (
    <div className="stack">
      <Card title="Reporte de ingresos">
        <div className="form-grid">
          <Field label="Desde" name="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Field label="Hasta" name="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <Select label="Empleado" name="userId" value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">Todos</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select label="Método de pago" name="method" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">Todos</option>
            <option value="EFECTIVO">Efectivo</option>
            <option value="TRANSFERENCIA">Transferencia</option>
          </Select>
          <Select label="Turno" name="shiftId" value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
            <option value="">Todos los turnos</option>
            {shifts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.userName} · {dateTimeLabel(s.openedAt)}
                {s.closedAt ? '' : ' (abierto)'}
              </option>
            ))}
          </Select>
        </div>
        <ErrorAlert error={error} />
      </Card>

      <div className="grid grid-4">
        <div className="kpi">
          <div className="kpi-label">Total efectivo</div>
          <div className="kpi-value">{money(t?.cashCents ?? 0)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Total transferencia</div>
          <div className="kpi-value">{money(t?.transferCents ?? 0)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Total general</div>
          <div className="kpi-value">{money(t?.totalCents ?? 0)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Cobros</div>
          <div className="kpi-value">{t?.count ?? 0}</div>
        </div>
      </div>

      <Card title="Cobros válidos">
        {data?.payments.length === 0 && <Empty>No hay registros en el período seleccionado.</Empty>}
        {data && data.payments.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Socio</th>
                  <th>Plan</th>
                  <th>Método</th>
                  <th>Cobró</th>
                  <th className="num">Monto</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{dateTimeLabel(p.createdAt)}</td>
                    <td>{p.memberName}</td>
                    <td>{p.planName}</td>
                    <td>{p.method === 'EFECTIVO' ? 'Efectivo' : `Transferencia${p.reference ? ` · ${p.reference}` : ''}`}</td>
                    <td>{p.createdByName}</td>
                    <td className="num">{money(p.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">
          <small>Los pagos anulados no se incluyen en estos totales.</small>
        </p>
      </Card>
    </div>
  );
}
