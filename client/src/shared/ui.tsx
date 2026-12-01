import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { ApiError } from './api.ts';

export function Card({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {actions && <div className="row">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Button({
  variant = 'primary',
  loading,
  children,
  disabled,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; loading?: boolean }) {
  return (
    <button className={`btn btn-${variant}${className ? ` ${className}` : ''}`} disabled={disabled || loading} {...rest}>
      {loading ? 'Procesando…' : children}
    </button>
  );
}

export function Field({
  label,
  error,
  hint,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  const id = rest.id ?? `f-${rest.name ?? label}`;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
      {hint && !error && <small className="muted">{hint}</small>}
      {error && (
        <small id={`${id}-err`} className="error-text" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

export function Select({
  label,
  error,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string }) {
  const id = rest.id ?? `s-${rest.name ?? label}`;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <select id={id} {...rest}>
        {children}
      </select>
      {error && (
        <small className="error-text" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'warning' | 'info'; children: ReactNode }) {
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

/** Muestra el mensaje de un error de API (red, validación, permisos…). */
export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = error instanceof ApiError ? error.message : 'Ocurrió un error inesperado';
  return <Alert kind="error">{msg}</Alert>;
}

export type Light = 'VERDE' | 'AMARILLO' | 'ROJO';
const lightLabel: Record<Light, string> = { VERDE: 'Verde', AMARILLO: 'Amarillo', ROJO: 'Rojo' };

export function LightBadge({ status }: { status: Light }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{lightLabel[status]}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
