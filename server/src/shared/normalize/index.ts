/** Correo: sin espacios al inicio/fin y en minúsculas (único en todo el SaaS). */
export const normalizeEmail = (s: string): string => s.trim().toLowerCase();

/** Documento de identidad: sin espacios ni guiones (único por gimnasio). */
export const normalizeDocument = (s: string): string => s.replace(/[\s-]/g, '').toLowerCase();

/** Nombres (planes, etc.): espacios colapsados y minúsculas, para comparar duplicados. */
export const normalizeName = (s: string): string => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Texto de búsqueda: sin acentos, mayúsculas ni espacios extra. */
export const normalizeSearch = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Teléfono: 10 a 15 dígitos; se permiten +, espacios, guiones y paréntesis. */
export const PHONE_RE = /^\+?[\d\s\-()]{7,20}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const t = phone.trim();
  if (!PHONE_RE.test(t)) return false;
  const digits = t.replace(/\D/g, '').length;
  return digits >= 10 && digits <= 15;
}

/** Política: mínimo 8 caracteres, al menos una mayúscula y un número. */
export function passwordIssues(pw: string): string[] {
  const issues: string[] = [];
  if (pw.length < 8) issues.push('mínimo 8 caracteres');
  if (!/[A-Z]/.test(pw)) issues.push('al menos una letra mayúscula');
  if (!/\d/.test(pw)) issues.push('al menos un número');
  return issues;
}
