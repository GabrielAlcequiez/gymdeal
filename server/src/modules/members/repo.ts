import { all, get, run } from '../../shared/db/index.ts';
import type { Db } from '../../shared/db/index.ts';

export interface MemberRow {
  id: number;
  gym_id: number;
  full_name: string;
  search_name: string;
  document: string;
  document_key: string;
  email: string;
  phone: string;
  checkin_code: string;
  created_by: number | null;
  created_at: string;
}

/** Todas las consultas filtran por gimnasio: un socio ajeno no existe para el llamador. */
export const findMember = (db: Db, gymId: number, id: number) =>
  get<MemberRow>(db, 'SELECT * FROM members WHERE id = ? AND gym_id = ?', id, gymId);

export const findByDocumentKey = (db: Db, gymId: number, documentKey: string) =>
  get<MemberRow>(db, 'SELECT * FROM members WHERE gym_id = ? AND document_key = ?', gymId, documentKey);

export const findByCode = (db: Db, gymId: number, code: string) =>
  get<MemberRow>(db, 'SELECT * FROM members WHERE gym_id = ? AND checkin_code = ?', gymId, code);

export const codeExists = (db: Db, gymId: number, code: string): boolean =>
  Boolean(get(db, 'SELECT 1 AS x FROM members WHERE gym_id = ? AND checkin_code = ?', gymId, code));

export function insertMember(
  db: Db,
  m: {
    gymId: number;
    fullName: string;
    searchName: string;
    document: string;
    documentKey: string;
    email: string;
    phone: string;
    code: string;
    createdBy: number;
    createdAt: string;
  },
): number {
  return run(
    db,
    `INSERT INTO members (gym_id, full_name, search_name, document, document_key, email, phone, checkin_code, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    m.gymId,
    m.fullName,
    m.searchName,
    m.document,
    m.documentKey,
    m.email,
    m.phone,
    m.code,
    m.createdBy,
    m.createdAt,
  ).id;
}

/** Búsqueda por nombre (sin acentos), documento (sin guiones) o código; vacío = todos. */
export function searchMembers(db: Db, gymId: number, q: { name: string; doc: string; code: string }) {
  if (!q.name) {
    return all<MemberRow>(db, 'SELECT * FROM members WHERE gym_id = ? ORDER BY search_name LIMIT 1000', gymId);
  }
  return all<MemberRow>(
    db,
    `SELECT * FROM members
     WHERE gym_id = ?
       AND (instr(search_name, ?) > 0
            OR (? <> '' AND instr(document_key, ?) > 0)
            OR instr(checkin_code, ?) > 0)
     ORDER BY search_name LIMIT 1000`,
    gymId,
    q.name,
    q.doc,
    q.doc,
    q.code,
  );
}
