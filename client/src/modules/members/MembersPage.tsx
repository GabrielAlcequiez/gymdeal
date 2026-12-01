import { Fragment, useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError } from '../../shared/api.ts';
import { useAuth } from '../../shared/auth.tsx';
import { AdjustExpiryForm } from './AdjustExpiryForm.tsx';
import { dateLabel } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, Card, Empty, ErrorAlert, Field, LightBadge, Select } from '../../shared/ui.tsx';
import type { Light } from '../../shared/ui.tsx';

export interface Member {
  id: number;
  fullName: string;
  document: string;
  email: string;
  phone: string;
  checkinCode: string;
  status: Light;
  statusLabel: string;
  expiresOn: string | null;
  planName: string | null;
}

const emptyForm = { fullName: '', document: '', email: '', phone: '' };

/** Registro y consulta rápida de socios (dueño y recepción). */
export function MembersPage() {
  const { me } = useAuth();
  const isOwner = me?.role === 'OWNER';
  const [adjusting, setAdjusting] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [members, setMembers] = useState<Member[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [created, setCreated] = useState<Member | null>(null);

  const load = useCallback(async () => {
    const res = await api<{ members: Member[] }>('/members', { query: { q, status } });
    setMembers(res.members);
  }, [q, status]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250); // pequeña espera mientras se escribe
    return () => clearTimeout(t);
  }, [load]);

  const save = useAction(async () => {
    const m = await api<Member>('/members', { body: form });
    setCreated(m);
    setForm(emptyForm);
    setShowForm(false);
    await load();
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCreated(null);
    void save.run();
  };
  const openForm = () => {
    const looksLikeName = /[a-zA-ZÀ-ÿ]/.test(q);
    setForm({ ...emptyForm, ...(q ? (looksLikeName ? { fullName: q } : { document: q }) : {}) });
    setCreated(null);
    setShowForm(true);
  };
  const f = save.fields;
  const existing = save.error instanceof ApiError ? (save.error.extra.existing as Member | undefined) : undefined;

  return (
    <div className="stack">
      {created && (
        <Alert kind="success">
          Socio <strong>{created.fullName}</strong> registrado. Código de check-in: <strong>{created.checkinCode}</strong>
        </Alert>
      )}

      {showForm && (
        <Card title="Nuevo socio" actions={<Button variant="ghost" onClick={() => setShowForm(false)}>Cerrar</Button>}>
          <form onSubmit={onSubmit} noValidate>
            <ErrorAlert error={save.error && Object.keys(f).length === 0 ? save.error : null} />
            {existing && (
              <Alert kind="warning">
                Ya existe el socio <strong>{existing.fullName}</strong> (código {existing.checkinCode}) con ese documento.{' '}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setQ(existing.document);
                    setShowForm(false);
                  }}
                >
                  Ver perfil
                </Button>
              </Alert>
            )}
            <div className="form-grid">
              <Field label="Nombre completo" name="fullName" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} error={f.fullName} />
              <Field label="Documento de identidad" name="document" value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} error={f.document} hint="Cédula o pasaporte" />
              <Field label="Correo" name="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={f.email} hint="Para enviar comprobantes" />
              <Field label="Teléfono" name="phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={f.phone} />
            </div>
            <Button type="submit" loading={save.loading}>
              Guardar socio
            </Button>
          </form>
        </Card>
      )}

      <Card
        title="Socios"
        actions={
          !showForm && (
            <Button onClick={openForm}>Nuevo socio</Button>
          )
        }
      >
        <div className="row" style={{ marginBottom: '0.75rem', alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <Field label="Buscar" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, documento o código" />
          </div>
          <div style={{ minWidth: 160 }}>
            <Select label="Estado" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos</option>
              <option value="VERDE">Verde</option>
              <option value="AMARILLO">Amarillo</option>
              <option value="ROJO">Rojo</option>
            </Select>
          </div>
        </div>

        {members?.length === 0 && (
          <div className="center">
            <Empty>No se encontraron socios</Empty>
            {!showForm && <Button onClick={openForm}>Registrar nuevo socio</Button>}
          </div>
        )}
        {members && members.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Socio</th>
                  <th>Documento</th>
                  <th>Plan</th>
                  <th>Vence</th>
                  <th>Estado</th>
                  <th>Código</th>
                  {isOwner && <th />}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <Fragment key={m.id}>
                    <tr>
                      <td>{m.fullName}</td>
                      <td>{m.document}</td>
                      <td>{m.planName ?? '—'}</td>
                      <td>{dateLabel(m.expiresOn)}</td>
                      <td>
                        <LightBadge status={m.status} /> <small className="muted">{m.statusLabel}</small>
                      </td>
                      <td>
                        <code>{m.checkinCode}</code>
                      </td>
                      {isOwner && (
                        <td className="num">
                          <Button variant="secondary" onClick={() => setAdjusting(adjusting === m.id ? null : m.id)}>
                            Ajustar vencimiento
                          </Button>
                        </td>
                      )}
                    </tr>
                    {isOwner && adjusting === m.id && (
                      <tr>
                        <td colSpan={7}>
                          <AdjustExpiryForm
                            memberId={m.id}
                            memberName={m.fullName}
                            currentExpiry={m.expiresOn}
                            onCancel={() => setAdjusting(null)}
                            onDone={() => {
                              setAdjusting(null);
                              void load();
                            }}
                          />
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
    </div>
  );
}
