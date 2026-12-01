import { AppError, notFound } from '../../shared/errors/index.ts';
import { normalizeDocument, normalizeEmail, normalizeSearch } from '../../shared/normalize/index.ts';
import type { AppContext } from '../../shared/context.ts';
import type { Light, MembershipState } from '../memberships/index.ts';
import * as repo from './repo.ts';
import type { MemberInput } from './schemas.ts';

/** Sin caracteres ambiguos (0/O, 1/I) para que sea fácil de dictar y teclear. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 100;

export interface MemberView {
  id: number;
  fullName: string;
  document: string;
  email: string;
  phone: string;
  checkinCode: string;
  createdAt: string;
  status: Light;
  statusLabel: string;
  expiresOn: string | null;
  daysLeft: number | null;
  daysOverdue: number | null;
  planName: string | null;
}

/** Lo que members necesita de memberships (inyectado en la composición). */
export interface MembershipsPort {
  statesFor(gymId: number, memberIds: number[]): Map<number, MembershipState>;
}

export function createMembersService(ctx: AppContext, memberships: MembershipsPort) {
  const { db, clock, rng } = ctx;

  const view = (m: repo.MemberRow, s: MembershipState): MemberView => ({
    id: m.id,
    fullName: m.full_name,
    document: m.document,
    email: m.email,
    phone: m.phone,
    checkinCode: m.checkin_code,
    createdAt: m.created_at,
    status: s.status,
    statusLabel: s.label,
    expiresOn: s.expiresOn,
    daysLeft: s.daysLeft,
    daysOverdue: s.daysOverdue,
    planName: s.planName,
  });

  const viewOne = (gymId: number, m: repo.MemberRow) => view(m, memberships.statesFor(gymId, [m.id]).get(m.id)!);

  /** Genera un código corto; si ya existe en el gimnasio, genera otro sin avisar al usuario. */
  function uniqueCode(gymId: number): string {
    for (let i = 0; i < MAX_CODE_ATTEMPTS; i++) {
      let code = '';
      for (let j = 0; j < CODE_LENGTH; j++) code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
      if (!repo.codeExists(db, gymId, code)) return code;
    }
    throw new AppError(500, 'CODE_GENERATION_FAILED', 'No se pudo generar un código único. Inténtalo de nuevo.');
  }

  function create(session: { gymId: number; userId: number }, input: MemberInput): MemberView {
    const documentKey = normalizeDocument(input.document);
    const existing = repo.findByDocumentKey(db, session.gymId, documentKey);
    if (existing) {
      const message = 'Ya existe un socio con ese documento en tu gimnasio.';
      throw new AppError(409, 'MEMBER_DUPLICATE', message, {
        fields: { document: message },
        extra: { existing: viewOne(session.gymId, existing) },
      });
    }
    const id = repo.insertMember(db, {
      gymId: session.gymId,
      fullName: input.fullName.trim().replace(/\s+/g, ' '),
      searchName: normalizeSearch(input.fullName),
      document: input.document.trim(),
      documentKey,
      email: normalizeEmail(input.email),
      phone: input.phone.trim(),
      code: uniqueCode(session.gymId),
      createdBy: session.userId,
      createdAt: clock.now().toISOString(),
    });
    return get(session.gymId, id);
  }

  function get(gymId: number, id: number): MemberView {
    const m = repo.findMember(db, gymId, id);
    if (!m) throw notFound('Socio no encontrado', 'MEMBER_NOT_FOUND');
    return viewOne(gymId, m);
  }

  function search(gymId: number, q: string | undefined, status: Light | undefined): MemberView[] {
    const term = normalizeSearch(q ?? '');
    const rows = repo.searchMembers(db, gymId, {
      name: term,
      doc: normalizeDocument(q ?? ''),
      code: (q ?? '').trim().toUpperCase(),
    });
    const states = memberships.statesFor(
      gymId,
      rows.map((r) => r.id),
    );
    const views = rows.map((r) => view(r, states.get(r.id)!));
    return status ? views.filter((v) => v.status === status) : views;
  }

  /**
   * Localiza un socio por código de check-in o documento (para HU-09).
   * Un valor que no corresponda a nadie devuelve undefined.
   */
  function findForCheckin(gymId: number, value: string): MemberView | undefined {
    const code = value.trim().toUpperCase();
    const row = repo.findByCode(db, gymId, code) ?? repo.findByDocumentKey(db, gymId, normalizeDocument(value));
    return row ? viewOne(gymId, row) : undefined;
  }

  return { create, get, search, findForCheckin };
}

export type MembersService = ReturnType<typeof createMembersService>;
