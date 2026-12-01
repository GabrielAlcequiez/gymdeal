import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/api.ts';
import { dateLabel, money } from '../../shared/format.ts';
import { Card, Empty, ErrorAlert, Field, LightBadge, Select } from '../../shared/ui.tsx';
import type { Light } from '../../shared/ui.tsx';
import { SalesChart, StatusBar } from './charts.tsx';
import type { DayTotal } from './charts.tsx';

interface Cards {
  activeMembers: number;
  overdueMembers: number;
  monthSalesCents: number;
  todayCheckins: number;
  totalMembers: number;
}
interface Overview {
  cards: Cards;
  charts?: { statusCounts: Record<Light, number>; salesByDay: DayTotal[] };
}
interface Row {
  id: number;
  fullName: string;
  phone: string;
  planName: string | null;
  expiresOn: string | null;
  status: Light;
  statusLabel: string;
}

const REFRESH_MS = 15_000;

const Value = ({ children }: { children: React.ReactNode | undefined }) =>
  children === undefined ? <span className="skeleton" aria-label="Cargando" /> : <>{children}</>;

/** Panel ejecutivo del dueño: KPIs "en vivo", dos gráficos y la cartera de socios filtrable. */
export function DashboardPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [o, p] = await Promise.all([
        api<Overview>('/dashboard'),
        api<{ members: Row[] }>('/dashboard/portfolio', { query: { status, q } }),
      ]);
      setData(o);
      setRows(p.members);
    } catch (e) {
      setError(e);
    }
  }, [status, q]);

  // actualización periódica y al volver a la pestaña
  useEffect(() => {
    const t = setTimeout(() => void load(), q ? 250 : 0);
    const interval = setInterval(() => void load(), REFRESH_MS);
    const onVisible = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, q]);

  const cards = data?.cards;
  return (
    <div className="stack">
      <div>
        <h1>Resumen del gimnasio</h1>
        <p className="muted">Se actualiza cada 15 segundos.</p>
      </div>
      <ErrorAlert error={error} />

      <div className="grid grid-4">
        <button type="button" className="kpi" onClick={() => setStatus('')} aria-label="Socios activos">
          <div className="kpi-label">Socios activos</div>
          <div className="kpi-value">
            <Value>{cards?.activeMembers}</Value>
          </div>
          <div className="kpi-hint">Verde + Amarillo</div>
        </button>
        <button type="button" className="kpi kpi-danger" onClick={() => setStatus('ROJO')} aria-label="Membresías vencidas / morosos">
          <div className="kpi-label">Membresías vencidas / morosos</div>
          <div className="kpi-value">
            <Value>{cards?.overdueMembers}</Value>
          </div>
          <div className="kpi-hint">Ver listado en Rojo</div>
        </button>
        <div className="kpi">
          <div className="kpi-label">Ventas del mes</div>
          <div className="kpi-value">
            <Value>{cards && money(cards.monthSalesCents)}</Value>
          </div>
          <div className="kpi-hint">Solo pagos válidos</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Check-ins del día</div>
          <div className="kpi-value">
            <Value>{cards?.todayCheckins}</Value>
          </div>
          <div className="kpi-hint">Accesos permitidos</div>
        </div>
      </div>

      {data?.charts && (
        <div className="grid grid-2">
          <Card title="Estado de los socios">
            <StatusBar counts={data.charts.statusCounts} />
          </Card>
          <Card title="Ventas de los últimos 7 días">
            <SalesChart days={data.charts.salesByDay} />
          </Card>
        </div>
      )}

      <Card title="Cartera de socios">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: '14rem' }}>
            <Field label="Buscar" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o documento" />
          </div>
          <div style={{ minWidth: '11rem' }}>
            <Select label="Estado" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos</option>
              <option value="VERDE">Verde</option>
              <option value="AMARILLO">Amarillo</option>
              <option value="ROJO">Rojo</option>
            </Select>
          </div>
        </div>

        {rows?.length === 0 && (
          <Empty>{cards?.totalMembers === 0 ? 'Aún no tienes socios registrados' : 'No hay socios que coincidan con el filtro.'}</Empty>
        )}
        {rows && rows.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Socio</th>
                  <th>Teléfono</th>
                  <th>Plan</th>
                  <th>Vence</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.fullName}</td>
                    <td>{r.phone}</td>
                    <td>{r.planName ?? '—'}</td>
                    <td>{dateLabel(r.expiresOn)}</td>
                    <td>
                      <LightBadge status={r.status} /> <small className="muted">{r.statusLabel}</small>
                    </td>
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
