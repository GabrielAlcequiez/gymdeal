import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../shared/api.ts';
import { money } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, Empty, ErrorAlert, Field } from '../../shared/ui.tsx';

interface Plan {
  id: number;
  name: string;
  durationDays: number;
  priceCents: number;
  active: boolean;
}

const emptyForm = { name: '', durationDays: '', priceDop: '' };

/** Configuración de planes de membresía (solo dueño). */
export function PlansPage() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPlans((await api<{ plans: Plan[] }>('/plans')).plans);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const save = useAction(async () => {
    const path = editing ? `/plans/${editing.id}` : '/plans';
    const plan = await api<Plan>(path, { method: editing ? 'PUT' : 'POST', body: form });
    setSaved(editing ? `Plan "${plan.name}" actualizado.` : `Plan "${plan.name}" creado y disponible para cobrar.`);
    setForm(emptyForm);
    setEditing(null);
    await load();
  });
  const toggle = useAction(async (p: Plan) => {
    await api(`/plans/${p.id}/${p.active ? 'deactivate' : 'activate'}`, { method: 'POST' });
    await load();
  });

  const startEdit = (p: Plan) => {
    setEditing(p);
    setSaved(null);
    setForm({ name: p.name, durationDays: String(p.durationDays), priceDop: String(p.priceCents / 100) });
  };
  const cancel = () => {
    setEditing(null);
    setForm(emptyForm);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(null);
    void save.run();
  };
  const f = save.fields;

  return (
    <div className="stack">
      <Card title={editing ? `Editar plan: ${editing.name}` : 'Nuevo plan'}>
        {saved && <Alert kind="success">{saved}</Alert>}
        <form onSubmit={onSubmit} noValidate>
          <ErrorAlert error={save.error && Object.keys(f).length === 0 ? save.error : null} />
          <div className="form-grid">
            <Field label="Nombre" name="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={f.name} placeholder="Mensualidad General" />
            <Field
              label="Duración (días)"
              name="durationDays"
              inputMode="numeric"
              value={form.durationDays}
              onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
              error={f.durationDays}
              placeholder="30"
            />
            <Field
              label="Precio (RD$)"
              name="priceDop"
              inputMode="decimal"
              value={form.priceDop}
              onChange={(e) => setForm({ ...form, priceDop: e.target.value })}
              error={f.priceDop}
              placeholder="1500"
            />
          </div>
          <div className="row">
            <Button type="submit" loading={save.loading}>
              {editing ? 'Guardar cambios' : 'Crear plan'}
            </Button>
            {editing && (
              <Button type="button" variant="secondary" onClick={cancel}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card title="Planes">
        <ErrorAlert error={toggle.error} />
        {plans?.length === 0 && <Empty>Aún no has creado planes.</Empty>}
        {plans && plans.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th className="num">Duración</th>
                  <th className="num">Precio</th>
                  <th>Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td className="num">{p.durationDays} días</td>
                    <td className="num">{money(p.priceCents)}</td>
                    <td>
                      <span className={`badge ${p.active ? 'badge-verde' : 'badge-gris'}`}>{p.active ? 'Activo' : 'Inactivo'}</span>
                    </td>
                    <td className="num">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <Button variant="secondary" onClick={() => startEdit(p)}>
                          Editar
                        </Button>
                        <Button variant="secondary" onClick={() => void toggle.run(p)} disabled={toggle.loading}>
                          {p.active ? 'Desactivar' : 'Reactivar'}
                        </Button>
                      </div>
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
