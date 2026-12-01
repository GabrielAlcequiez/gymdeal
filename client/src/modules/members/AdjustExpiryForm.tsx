import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../shared/api.ts';
import { dateLabel } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Button, ErrorAlert, Field } from '../../shared/ui.tsx';

/**
 * Ajuste manual de la fecha de vencimiento (solo dueño): cortesía, cierre del local
 * o error administrativo. No genera ingresos; deja auditoría con el motivo.
 */
export function AdjustExpiryForm({
  memberId,
  memberName,
  currentExpiry,
  onDone,
  onCancel,
}: {
  memberId: number;
  memberName: string;
  currentExpiry: string | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [expiresOn, setExpiresOn] = useState(currentExpiry ?? '');
  const [reason, setReason] = useState('');
  const save = useAction(async () => {
    await api(`/memberships/${memberId}/adjustment`, { body: { expiresOn, reason } });
    onDone();
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void save.run();
  };
  const f = save.fields;
  return (
    <form onSubmit={onSubmit} noValidate>
      <p style={{ margin: '0 0 0.5rem' }}>
        <strong>Ajustar vencimiento de {memberName}</strong> · actual: {dateLabel(currentExpiry)}
      </p>
      <ErrorAlert error={save.error && Object.keys(f).length === 0 ? save.error : null} />
      <div className="form-grid">
        <Field label="Nueva fecha de vencimiento" name="expiresOn" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} error={f.expiresOn} />
        <Field
          label="Motivo"
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={f.reason}
          hint="Obligatorio, mínimo 10 caracteres"
        />
      </div>
      <div className="row">
        <Button type="submit" loading={save.loading}>
          Guardar ajuste
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
