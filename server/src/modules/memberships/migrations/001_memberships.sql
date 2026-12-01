-- Vigencia vigente de cada socio. Sin fila (o expires_on NULL) = sin membresía.
-- expires_on es una fecha local YYYY-MM-DD: la membresía vale hasta las 23:59:59 de ese día.
CREATE TABLE memberships (
  member_id INTEGER PRIMARY KEY REFERENCES members (id),
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  expires_on TEXT,
  plan_id INTEGER,
  plan_name TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_memberships_gym_expires ON memberships (gym_id, expires_on);
