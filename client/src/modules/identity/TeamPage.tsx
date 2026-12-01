import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../shared/api.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, ErrorAlert, Field } from '../../shared/ui.tsx';

interface Staff {
  id: number;
  name: string;
  email: string;
  role: 'OWNER' | 'RECEPCION';
  active: boolean;
  mustChangePassword: boolean;
}

const emptyForm = { name: '', email: '', temporaryPassword: '' };

/** Gestión de cuentas de recepción (solo dueño). */
export function TeamPage() {
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [created, setCreated] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStaff((await api<{ users: Staff[] }>('/users')).users);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = useAction(async () => {
    const u = await api<Staff>('/users', { body: form });
    setCreated(u.name);
    setForm(emptyForm);
    await load();
  });
  const toggle = useAction(async (u: Staff) => {
    await api(`/users/${u.id}/${u.active ? 'deactivate' : 'activate'}`, { method: 'POST' });
    await load();
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCreated(null);
    void create.run();
  };
  const f = create.fields;

  return (
    <div className="stack">
      <Card title="Nueva cuenta de recepción">
        {created && <Alert kind="success">Cuenta creada para {created}. Deberá cambiar la contraseña temporal al ingresar.</Alert>}
        <form onSubmit={onSubmit} noValidate>
          <ErrorAlert error={create.error && Object.keys(f).length === 0 ? create.error : null} />
          <div className="form-grid">
            <Field label="Nombre" name="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={f.name} />
            <Field label="Correo" name="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={f.email} />
            <Field
              label="Contraseña temporal"
              name="temporaryPassword"
              type="text"
              value={form.temporaryPassword}
              onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })}
              error={f.temporaryPassword}
              hint="Mínimo 8 caracteres, una mayúscula y un número"
            />
          </div>
          <Button type="submit" loading={create.loading}>
            Crear cuenta
          </Button>
        </form>
      </Card>

      <Card title="Equipo">
        <ErrorAlert error={toggle.error} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {staff?.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.role === 'OWNER' ? 'Dueño' : 'Recepción'}</td>
                  <td>
                    <span className={`badge ${u.active ? 'badge-verde' : 'badge-gris'}`}>{u.active ? 'Activa' : 'Desactivada'}</span>
                    {u.mustChangePassword && <span className="badge badge-amarillo" style={{ marginLeft: 6 }}>Contraseña temporal</span>}
                  </td>
                  <td className="num">
                    {u.role !== 'OWNER' && (
                      <Button variant={u.active ? 'secondary' : 'primary'} onClick={() => void toggle.run(u)} disabled={toggle.loading}>
                        {u.active ? 'Desactivar' : 'Reactivar'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
