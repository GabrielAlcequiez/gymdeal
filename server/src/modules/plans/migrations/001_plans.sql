-- Planes de membresía por gimnasio. Precio en centavos de DOP.
CREATE TABLE plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  name TEXT NOT NULL,
  -- nombre normalizado (trim, espacios colapsados, minúsculas): único por gimnasio
  name_key TEXT NOT NULL,
  duration_days INTEGER NOT NULL CHECK (duration_days >= 1),
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (gym_id, name_key)
);
