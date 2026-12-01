import { useState } from 'react';
import { dateLabel, money } from '../../shared/format.ts';
import { Empty } from '../../shared/ui.tsx';
import type { Light } from '../../shared/ui.tsx';

/* ───────────── Socios por semáforo: una barra segmentada + leyenda ───────────── */

const STATUS_META: Array<{ key: Light; label: string; seg: string }> = [
  { key: 'VERDE', label: 'Verde · al día', seg: 'seg-verde' },
  { key: 'AMARILLO', label: 'Amarillo · por vencer', seg: 'seg-amarillo' },
  { key: 'ROJO', label: 'Rojo · vencidos o sin membresía', seg: 'seg-rojo' },
];

export function StatusBar({ counts }: { counts: Record<Light, number> }) {
  const total = counts.VERDE + counts.AMARILLO + counts.ROJO;
  if (total === 0) return <Empty>Aún no tienes socios registrados</Empty>;
  const summary = STATUS_META.map((m) => `${counts[m.key]} ${m.label}`).join(', ');
  return (
    <div>
      {/* segmentos separados por 2px de superficie; el texto va en la leyenda, no sobre el color */}
      <div className="stacked" role="img" aria-label={`Socios por estado: ${summary}`}>
        {STATUS_META.filter((m) => counts[m.key] > 0).map((m) => (
          <span key={m.key} className={m.seg} style={{ flex: `${counts[m.key]} 1 0` }} title={`${m.label}: ${counts[m.key]}`} />
        ))}
      </div>
      <ul className="legend">
        {STATUS_META.map((m) => (
          <li key={m.key}>
            <span className={`swatch ${m.seg}`} aria-hidden="true" />
            <span>{m.label}</span>
            <strong>{counts[m.key]}</strong>
            <span className="muted">({Math.round((counts[m.key] / total) * 100)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────── Ventas de los últimos 7 días: columnas con tooltip y tabla ───────────── */

export interface DayTotal {
  date: string;
  cents: number;
}

const W = 560;
const H = 220;
const M = { top: 20, right: 8, bottom: 28, left: 64 };
const R = 4; // radio del extremo de la columna

/** Techo "redondo" (1, 2, 5 × 10ⁿ) en pesos, para que las marcas del eje sean legibles. */
function niceMax(cents: number): number {
  const pesos = Math.max(cents / 100, 1);
  const pow = 10 ** Math.floor(Math.log10(pesos));
  const step = [1, 2, 5, 10].find((s) => s * pow >= pesos)!;
  return step * pow * 100;
}

const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const pesos = (cents: number) => `RD$${(cents / 100).toLocaleString('es-DO', { maximumFractionDigits: 0 })}`;

export function SalesChart({ days }: { days: DayTotal[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = days.reduce((s, d) => s + d.cents, 0);
  if (total === 0) return <Empty>Sin ventas en los últimos 7 días</Empty>;

  const max = niceMax(Math.max(...days.map((d) => d.cents)));
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const band = plotW / days.length;
  const barW = Math.min(band * 0.55, 40);
  const y = (c: number) => M.top + plotH - (c / max) * plotH;
  const top = days.reduce((best, d, i) => (d.cents > days[best].cents ? i : best), 0);
  const ticks = [0, max / 2, max];

  return (
    <div className="chart-wrap">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Ventas de los últimos 7 días: ${money(total)} en total. Día más alto: ${dateLabel(days[top].date)}, ${money(days[top].cents)}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="chart-grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            <text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {pesos(t)}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const cx = M.left + band * i + band / 2;
          const x = cx - barW / 2;
          const h = (d.cents / max) * plotH;
          const yy = y(d.cents);
          return (
            <g key={d.date}>
              {d.cents > 0 && (
                <path
                  className={`chart-bar${hover !== null && hover !== i ? ' dim' : ''}`}
                  d={`M${x},${yy + h} L${x},${yy + R} Q${x},${yy} ${x + R},${yy} L${x + barW - R},${yy} Q${x + barW},${yy} ${x + barW},${yy + R} L${x + barW},${yy + h} Z`}
                />
              )}
              {i === top && (
                <text x={cx} y={yy - 6} textAnchor="middle" style={{ fill: 'var(--ds-text)', fontWeight: 'var(--ds-font-weight-bold)' }}>
                  {pesos(d.cents)}
                </text>
              )}
              <text x={cx} y={H - 8} textAnchor="middle" style={i === days.length - 1 ? { fill: 'var(--ds-text)', fontWeight: 'var(--ds-font-weight-bold)' } : undefined}>
                {i === days.length - 1 ? 'Hoy' : shortDate(d.date)}
              </text>
              {/* zona de contacto de toda la columna, más grande que la marca */}
              <rect
                x={M.left + band * i}
                y={M.top}
                width={band}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${dateLabel(d.date)}: ${money(d.cents)}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="chart-tooltip"
          role="status"
          style={{ left: `${((M.left + band * hover + band / 2) / W) * 100}%`, top: `${(Math.max(y(days[hover].cents) - 8, 24) / H) * 100}%` }}
        >
          <strong>{dateLabel(days[hover].date)}</strong>
          {money(days[hover].cents)}
        </div>
      )}
      <details className="chart-table">
        <summary>Ver datos en tabla</summary>
        <table>
          <thead>
            <tr>
              <th>Día</th>
              <th className="num">Ventas</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{dateLabel(d.date)}</td>
                <td className="num">{money(d.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
