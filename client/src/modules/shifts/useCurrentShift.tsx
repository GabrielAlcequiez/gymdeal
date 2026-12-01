import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/api.ts';
import { dateTimeLabel } from '../../shared/format.ts';
import { useAction } from '../../shared/hooks.ts';
import { Alert, Button, ErrorAlert } from '../../shared/ui.tsx';

export interface Shift {
  id: number;
  userId: number;
  userName: string;
  openedAt: string;
  closedAt: string | null;
}

/** Turno abierto del usuario actual (undefined = cargando, null = sin turno). */
export function useCurrentShift() {
  const [shift, setShift] = useState<Shift | null | undefined>(undefined);
  const load = useCallback(async () => {
    setShift((await api<{ shift: Shift | null }>('/shifts/current')).shift);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const open = useAction(async () => {
    setShift(await api<Shift>('/shifts/open', { method: 'POST' }));
  });
  return { shift, reload: load, open };
}

/** Franja de estado del turno con el botón "Iniciar turno". */
export function ShiftBar({ state }: { state: ReturnType<typeof useCurrentShift> }) {
  const { shift, open } = state;
  if (shift === undefined) return null;
  if (shift) {
    return (
      <Alert kind="info">
        Turno abierto desde {dateTimeLabel(shift.openedAt)} · {shift.userName}
      </Alert>
    );
  }
  return (
    <Alert kind="warning">
      <div className="row spread">
        <span>No tienes un turno abierto. Inícialo para poder registrar cobros.</span>
        <Button onClick={() => void open.run()} loading={open.loading}>
          Iniciar turno
        </Button>
      </div>
      <ErrorAlert error={open.error} />
    </Alert>
  );
}
