import type { AppContext } from '../../shared/context.ts';
import { addDays, dayEndUtc, dayStartUtc, localDate, monthStart, nextMonthStart } from '../../shared/time/clock.ts';
import type { MemberView } from '../members/index.ts';
import type { PaymentView } from '../payments/index.ts';

export type Light = 'VERDE' | 'AMARILLO' | 'ROJO';

/** Lo que el dashboard necesita de otros módulos (inyectado en la composición). */
export interface DashboardDeps {
  searchMembers(gymId: number, q: string | undefined, status: Light | undefined): MemberView[];
  income(gymId: number, f: { fromUtc: string | null; toUtc: string | null }): PaymentView[];
  countAllowedCheckins(gymId: number, fromUtc: string, toUtc: string): number;
}

export interface DashboardCards {
  /** Socios activos: Verde + Amarillo. */
  activeMembers: number;
  /** Membresías vencidas / morosos: Rojo. */
  overdueMembers: number;
  /** Suma de pagos válidos del mes calendario en curso (hora local), en centavos. */
  monthSalesCents: number;
  /** Accesos permitidos (Verde y Amarillo) del día de hoy. */
  todayCheckins: number;
  totalMembers: number;
}

export interface DashboardOverview {
  cards: DashboardCards;
  charts: {
    /** Socios por color del semáforo (Verde + Amarillo + Rojo = total). */
    statusCounts: Record<Light, number>;
    /** Ventas válidas de los últimos 7 días (hora local), más antiguo primero. */
    salesByDay: Array<{ date: string; cents: number }>;
  };
}

const SALES_DAYS = 7;

export interface PortfolioRow {
  id: number;
  fullName: string;
  document: string;
  phone: string;
  planName: string | null;
  expiresOn: string | null;
  status: Light;
  statusLabel: string;
  daysLeft: number | null;
  daysOverdue: number | null;
}

export function createDashboardService(ctx: AppContext, deps: DashboardDeps) {
  const { clock } = ctx;

  function cards(gymId: number): DashboardCards {
    return overview(gymId).cards;
  }

  /** Tarjetas + datos de las dos gráficas (semáforo y ventas de los últimos 7 días). */
  function overview(gymId: number): DashboardOverview {
    const members = deps.searchMembers(gymId, undefined, undefined);
    const today = clock.today();
    const sales = deps
      .income(gymId, { fromUtc: dayStartUtc(monthStart(today)), toUtc: dayStartUtc(nextMonthStart(today)) })
      .reduce((sum, p) => sum + p.amountCents, 0);

    // ventas por día local, hoy incluido; los días sin cobros valen 0
    const days = Array.from({ length: SALES_DAYS }, (_, i) => addDays(today, i - (SALES_DAYS - 1)));
    const byDay = new Map(days.map((d) => [d, 0]));
    for (const p of deps.income(gymId, { fromUtc: dayStartUtc(days[0]), toUtc: dayEndUtc(today) })) {
      const day = localDate(new Date(p.createdAt));
      byDay.set(day, (byDay.get(day) ?? 0) + p.amountCents);
    }

    return {
      cards: {
        activeMembers: members.filter((m) => m.status !== 'ROJO').length,
        overdueMembers: members.filter((m) => m.status === 'ROJO').length,
        monthSalesCents: sales,
        todayCheckins: deps.countAllowedCheckins(gymId, dayStartUtc(today), dayEndUtc(today)),
        totalMembers: members.length,
      },
      charts: {
        statusCounts: {
          VERDE: members.filter((m) => m.status === 'VERDE').length,
          AMARILLO: members.filter((m) => m.status === 'AMARILLO').length,
          ROJO: members.filter((m) => m.status === 'ROJO').length,
        },
        salesByDay: days.map((date) => ({ date, cents: byDay.get(date) ?? 0 })),
      },
    };
  }

  /**
   * Cartera de socios para dar seguimiento al cobro.
   * Rojo: de mayor a menor atraso (sin membresía al final). Verde/Amarillo: los que vencen primero arriba.
   */
  function portfolio(gymId: number, q: string | undefined, status: Light | undefined): PortfolioRow[] {
    const rows = deps.searchMembers(gymId, q, status).map<PortfolioRow>((m) => ({
      id: m.id,
      fullName: m.fullName,
      document: m.document,
      phone: m.phone,
      planName: m.planName,
      expiresOn: m.expiresOn,
      status: m.status,
      statusLabel: m.statusLabel,
      daysLeft: m.daysLeft,
      daysOverdue: m.daysOverdue,
    }));
    const rank = (r: PortfolioRow): number => {
      if (r.status === 'ROJO') return r.daysOverdue === null ? 1e9 : -r.daysOverdue; // más atrasados primero
      return r.daysLeft ?? 0;
    };
    const order: Record<Light, number> = { ROJO: 0, AMARILLO: 1, VERDE: 2 };
    return rows.sort((a, b) => order[a.status] - order[b.status] || rank(a) - rank(b) || a.fullName.localeCompare(b.fullName, 'es'));
  }

  return { cards, overview, portfolio };
}

export type DashboardService = ReturnType<typeof createDashboardService>;
