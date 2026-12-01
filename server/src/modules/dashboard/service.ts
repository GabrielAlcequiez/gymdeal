import type { AppContext } from '../../shared/context.ts';
import { dayEndUtc, dayStartUtc, monthStart, nextMonthStart } from '../../shared/time/clock.ts';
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
    const members = deps.searchMembers(gymId, undefined, undefined);
    const today = clock.today();
    const sales = deps
      .income(gymId, { fromUtc: dayStartUtc(monthStart(today)), toUtc: dayStartUtc(nextMonthStart(today)) })
      .reduce((sum, p) => sum + p.amountCents, 0);
    return {
      activeMembers: members.filter((m) => m.status !== 'ROJO').length,
      overdueMembers: members.filter((m) => m.status === 'ROJO').length,
      monthSalesCents: sales,
      todayCheckins: deps.countAllowedCheckins(gymId, dayStartUtc(today), dayEndUtc(today)),
      totalMembers: members.length,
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

  return { cards, portfolio };
}

export type DashboardService = ReturnType<typeof createDashboardService>;
