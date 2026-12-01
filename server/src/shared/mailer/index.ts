import { all, run } from '../db/index.ts';
import type { Db } from '../db/index.ts';
import type { Clock } from '../time/clock.ts';
import type { Config } from '../config.ts';

export interface MailMessage {
  to: string | null | undefined;
  subject: string;
  body: string;
  /** Tipo de correo: VERIFICACION, COMPROBANTE, ... */
  kind: string;
  gymId?: number | null;
}

export type MailStatus = 'ENVIADO' | 'FALLIDO';

export interface MailResult {
  id: number;
  status: MailStatus;
  error?: string;
}

export interface EmailRow {
  id: number;
  gym_id: number | null;
  to_email: string;
  subject: string;
  body: string;
  kind: string;
  status: MailStatus;
  error: string | null;
  created_at: string;
}

export interface Mailer {
  /** Nunca lanza: un fallo de correo no debe bloquear la operación de negocio. */
  send(msg: MailMessage): MailResult;
  list(opts?: { to?: string; kind?: string; limit?: number }): EmailRow[];
}

/**
 * Mailer de desarrollo: guarda cada correo en la tabla `emails`.
 * Si `config.mailFail` está activo (o el destinatario no tiene correo) el
 * mensaje se registra como FALLIDO, para auditoría.
 */
export function createMailer(db: Db, clock: Clock, config: Pick<Config, 'mailFail'>): Mailer {
  return {
    send(msg) {
      const to = (msg.to ?? '').trim();
      let status: MailStatus = 'ENVIADO';
      let error: string | undefined;
      if (!to) {
        status = 'FALLIDO';
        error = 'El destinatario no tiene correo registrado';
      } else if (config.mailFail) {
        status = 'FALLIDO';
        error = 'Servicio de correo no disponible';
      }
      const { id } = run(
        db,
        `INSERT INTO emails (gym_id, to_email, subject, body, kind, status, error, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        msg.gymId ?? null,
        to,
        msg.subject,
        msg.body,
        msg.kind,
        status,
        error ?? null,
        clock.now().toISOString(),
      );
      return { id, status, error };
    },
    list(opts = {}) {
      const where: string[] = [];
      const params: (string | number)[] = [];
      if (opts.to) {
        where.push('to_email = ?');
        params.push(opts.to.trim().toLowerCase());
      }
      if (opts.kind) {
        where.push('kind = ?');
        params.push(opts.kind);
      }
      const sql = `SELECT * FROM emails ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
                   ORDER BY id DESC LIMIT ?`;
      return all<EmailRow>(db, sql, ...params, opts.limit ?? 50);
    },
  };
}
