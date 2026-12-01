-- Turnos de caja. Un usuario solo puede tener un turno abierto a la vez.
-- Las columnas de cierre las usa HU-08 (declaración de efectivo).
CREATE TABLE shifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  user_id INTEGER NOT NULL REFERENCES users (id),
  -- nombre del usuario al abrir el turno (el historial no cambia si se desactiva)
  user_name TEXT NOT NULL,
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  declared_cash_cents INTEGER,
  expected_cash_cents INTEGER,
  difference_cents INTEGER,
  note TEXT
);
CREATE UNIQUE INDEX idx_shifts_one_open_per_user ON shifts (user_id) WHERE closed_at IS NULL;
CREATE INDEX idx_shifts_gym ON shifts (gym_id, opened_at);
