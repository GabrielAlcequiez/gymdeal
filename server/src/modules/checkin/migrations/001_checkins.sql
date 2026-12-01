-- Asistencias: solo se registran los accesos permitidos (Verde y Amarillo).
CREATE TABLE checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms (id),
  member_id INTEGER NOT NULL REFERENCES members (id),
  member_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('VERDE', 'AMARILLO')),
  expires_on TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users (id),
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_checkins_member ON checkins (member_id, id);
CREATE INDEX idx_checkins_gym_created ON checkins (gym_id, created_at);
