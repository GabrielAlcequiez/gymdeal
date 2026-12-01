import { useEffect, useState } from 'react';
import { api } from '../../shared/api.ts';
import { dateTimeLabel } from '../../shared/format.ts';
import { Alert, Button, Card, Empty } from '../../shared/ui.tsx';

interface Email {
  id: number;
  to_email: string;
  subject: string;
  body: string;
  kind: string;
  status: 'ENVIADO' | 'FALLIDO';
  error: string | null;
  created_at: string;
}

const URL_RE = /(https?:\/\/[^\s]+)/g;

function Body({ text }: { text: string }) {
  return (
    <pre style={{ whiteSpace: 'pre-wrap', margin: 0, font: 'inherit' }}>
      {text.split(URL_RE).map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part}>
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </pre>
  );
}

/** Bandeja de correos de desarrollo: no hay SMTP real, aquí se leen los enlaces. */
export function DevOutboxPage() {
  const [emails, setEmails] = useState<Email[] | null>(null);
  const load = () => api<{ emails: Email[] }>('/dev/outbox').then((r) => setEmails(r.emails));
  useEffect(() => {
    void load();
  }, []);

  return (
    <Card title="Bandeja de desarrollo" actions={<Button variant="secondary" onClick={() => void load()}>Actualizar</Button>}>
      <Alert kind="info">Solo desarrollo: aquí aparecen los correos que el sistema enviaría (verificación, comprobantes).</Alert>
      {emails === null && <p className="muted">Cargando…</p>}
      {emails?.length === 0 && <Empty>No hay correos todavía.</Empty>}
      <div className="stack">
        {emails?.map((m) => (
          <div key={m.id} className="card">
            <div className="row spread">
              <strong>{m.subject}</strong>
              <span className={`badge ${m.status === 'ENVIADO' ? 'badge-verde' : 'badge-rojo'}`}>{m.status}</span>
            </div>
            <p className="muted" style={{ margin: '0.25rem 0 0.5rem' }}>
              Para: {m.to_email || '(sin correo)'} · {dateTimeLabel(m.created_at)} · {m.kind}
              {m.error ? ` · ${m.error}` : ''}
            </p>
            <Body text={m.body} />
          </div>
        ))}
      </div>
    </Card>
  );
}
