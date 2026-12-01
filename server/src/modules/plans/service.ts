import { AppError, notFound } from '../../shared/errors/index.ts';
import { normalizeName } from '../../shared/normalize/index.ts';
import type { AppContext } from '../../shared/context.ts';
import * as repo from './repo.ts';
import type { PlanInput } from './schemas.ts';

export interface Plan {
  id: number;
  name: string;
  durationDays: number;
  priceCents: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

const view = (p: repo.PlanRow): Plan => ({
  id: p.id,
  name: p.name,
  durationDays: p.duration_days,
  priceCents: p.price_cents,
  active: Boolean(p.active),
  createdAt: p.created_at,
  updatedAt: p.updated_at,
});

export function createPlansService(ctx: AppContext) {
  const { db, clock } = ctx;

  function duplicate(): AppError {
    const message = 'Ya existe un plan con ese nombre en tu gimnasio.';
    return new AppError(409, 'PLAN_DUPLICATE', message, { fields: { name: message } });
  }

  function list(gymId: number, onlyActive: boolean): Plan[] {
    return repo.listPlans(db, gymId, onlyActive).map(view);
  }

  function get(gymId: number, id: number): Plan {
    const row = repo.findPlan(db, gymId, id);
    if (!row) throw notFound('Plan no encontrado', 'PLAN_NOT_FOUND');
    return view(row);
  }

  function create(gymId: number, input: PlanInput): Plan {
    const nameKey = normalizeName(input.name);
    if (repo.findByKey(db, gymId, nameKey)) throw duplicate();
    const id = repo.insertPlan(db, {
      gymId,
      name: input.name.trim().replace(/\s+/g, ' '),
      nameKey,
      durationDays: input.durationDays,
      priceCents: input.priceDop,
      at: clock.now().toISOString(),
    });
    return get(gymId, id);
  }

  function update(gymId: number, id: number, input: PlanInput): Plan {
    const current = get(gymId, id);
    const nameKey = normalizeName(input.name);
    const clash = repo.findByKey(db, gymId, nameKey);
    if (clash && clash.id !== current.id) throw duplicate();
    repo.updatePlan(db, id, {
      name: input.name.trim().replace(/\s+/g, ' '),
      nameKey,
      durationDays: input.durationDays,
      priceCents: input.priceDop,
      at: clock.now().toISOString(),
    });
    return get(gymId, id);
  }

  function setActive(gymId: number, id: number, active: boolean): Plan {
    get(gymId, id);
    repo.setActive(db, id, active, clock.now().toISOString());
    return get(gymId, id);
  }

  /** Plan activo disponible para cobrar; falla si no existe, es de otro gimnasio o está inactivo. */
  function getActive(gymId: number, id: number): Plan {
    const plan = get(gymId, id);
    if (!plan.active) {
      throw new AppError(409, 'PLAN_INACTIVE', 'El plan está inactivo y no puede usarse para nuevos cobros.');
    }
    return plan;
  }

  return { list, get, create, update, setActive, getActive };
}

export type PlansService = ReturnType<typeof createPlansService>;
