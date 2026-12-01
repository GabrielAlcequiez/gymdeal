-- Pagos. Guardan copia (snapshot) del plan y del monto: cambiar o desactivar un plan
-- nunca altera pagos ya registrados. Los pagos se anulan (soft), jamás se borran.
CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  member_id INTEGER NOT NULL REFERENCES members (id),
  member_name TEXT NOT NULL,
  plan_id INTEGER NOT NULL REFERENCES plans (id),
  plan_name TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method TEXT NOT NULL CHECK (method IN ('EFECTIVO', 'TRANSFERENCIA')),
  reference TEXT,
  shift_id INTEGER NOT NULL REFERENCES shifts (id),
  created_by INTEGER NOT NULL REFERENCES users (id),
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_before TEXT,
  expires_after TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVO' CHECK (status IN ('ACTIVO', 'ANULADO')),
  voided_at TEXT,
  voided_by INTEGER,
  voided_by_name TEXT,
  void_reason TEXT,
  receipt_status TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (receipt_status IN ('PENDIENTE', 'ENVIADO', 'FALLIDO')),
  receipt_error TEXT,
  idempotency_key TEXT
);
CREATE UNIQUE INDEX idx_payments_idempotency ON payments (gym_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX idx_payments_member ON payments (member_id, id);
CREATE INDEX idx_payments_gym_created ON payments (gym_id, created_at);
CREATE INDEX idx_payments_shift ON payments (shift_id);
