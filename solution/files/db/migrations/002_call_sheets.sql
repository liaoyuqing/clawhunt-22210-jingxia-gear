CREATE TABLE IF NOT EXISTS call_sheets (
  sheet_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  shoot_on TEXT NOT NULL,
  load_in_at TEXT NOT NULL,
  return_at TEXT NOT NULL,
  revision INTEGER NOT NULL,
  status TEXT NOT NULL,
  synced_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS call_sheet_needs (
  sheet_id TEXT NOT NULL,
  category TEXT NOT NULL,
  qty INTEGER NOT NULL,
  PRIMARY KEY (sheet_id, category)
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  sheet_id TEXT NOT NULL,
  sheet_revision INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_at TEXT,
  cancelled_at TEXT,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS reservation_items (
  reservation_id TEXT NOT NULL,
  category TEXT NOT NULL,
  qty INTEGER NOT NULL,
  PRIMARY KEY (reservation_id, category)
);

CREATE TABLE IF NOT EXISTS reservation_days (
  reservation_id TEXT NOT NULL,
  gear_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (gear_id, day)
);

CREATE INDEX IF NOT EXISTS idx_reservation_days_reservation ON reservation_days(reservation_id);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
