CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  court_id TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  player_name TEXT NOT NULL,
  UNIQUE (court_id, starts_at)
);
