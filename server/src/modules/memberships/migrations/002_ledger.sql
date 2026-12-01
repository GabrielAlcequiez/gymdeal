-- Ledger de cambios de vigencia: cada pago y cada ajuste manual deja un evento con
-- la fecha anterior y la nueva. Permite revertir (HU-06) sin recalcular a ciegas.
CREATE TABLE membership_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  member_id INTEGER NOT NULL REFERENCES members (id),
  type TEXT NOT NULL CHECK (type IN ('PAYMENT', 'ADJUSTMENT')),
  -- pago que originó el evento (sin FK: payments se crea después y depende de este módulo)
  payment_id INTEGER,
  expires_before TEXT,
  expires_after TEXT NOT NULL,
  plan_id INTEGER,
  plan_name TEXT,
  reason TEXT,
  created_by INTEGER,
  created_by_name TEXT,
  created_at TEXT NOT NULL,
  voided_at TEXT,
  voided_by INTEGER,
  void_reason TEXT
);
CREATE INDEX idx_membership_events_member ON membership_events (member_id, id);
