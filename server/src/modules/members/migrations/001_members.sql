-- Socios de cada gimnasio. El documento es único por gimnasio (no en todo el SaaS).
CREATE TABLE members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  full_name TEXT NOT NULL,
  -- nombre sin acentos/mayúsculas/espacios extra, para búsquedas
  search_name TEXT NOT NULL,
  document TEXT NOT NULL,
  -- documento sin espacios ni guiones, para duplicados y búsqueda
  document_key TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  -- código corto de check-in, único dentro del gimnasio
  checkin_code TEXT NOT NULL,
  created_by INTEGER REFERENCES users (id),
  created_at TEXT NOT NULL,
  UNIQUE (gym_id, document_key),
  UNIQUE (gym_id, checkin_code)
);
