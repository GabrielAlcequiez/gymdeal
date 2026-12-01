-- Bandeja de correos de la aplicación (en desarrollo no hay SMTP real).
CREATE TABLE emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ENVIADO', 'FALLIDO')),
  error TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_emails_to ON emails (to_email, id DESC);
