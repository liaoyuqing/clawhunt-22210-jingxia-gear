PRAGMA foreign_keys = ON;

CREATE TABLE users (
  username TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL,
  login_code TEXT NOT NULL
);

CREATE TABLE gear (
  id TEXT PRIMARY KEY,
  serial_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE kits (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE kit_items (
  kit_code TEXT NOT NULL,
  category TEXT NOT NULL,
  qty INTEGER NOT NULL,
  PRIMARY KEY (kit_code, category)
);

CREATE TABLE direct_orders (
  id TEXT PRIMARY KEY,
  order_no TEXT NOT NULL,
  customer TEXT NOT NULL,
  gear_id TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE maintenance (
  id TEXT PRIMARY KEY,
  gear_id TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  created_at TEXT NOT NULL
);

