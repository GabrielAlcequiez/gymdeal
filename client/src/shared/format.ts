/** Montos en centavos de DOP → "RD$1,500.00". */
export function money(cents: number): string {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' })
    .format(cents / 100)
    .replace('DOP', 'RD$')
    .replace(/\s/g, '');
}

/** YYYY-MM-DD → "02/12/2026". */
export function dateLabel(date: string | null | undefined): string {
  if (!date) return '—';
  const [y, m, d] = date.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** ISO UTC → "02/12/2026 10:15" en hora de Santo Domingo. */
export function dateTimeLabel(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: 'America/Santo_Domingo',
    dateStyle: 'short',
    timeStyle: 'short',
    hour12: false,
  }).format(new Date(iso));
}
