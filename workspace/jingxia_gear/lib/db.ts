import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const KEY = Symbol.for('jingxia.gear.db');

export function getDb(): DatabaseSync {
  const store = globalThis as unknown as Record<symbol, DatabaseSync | undefined>;
  let db = store[KEY];
  if (!db) {
    const dbPath = process.env.JINGXIA_DB_PATH || path.join(process.cwd(), 'data', 'jingxia.db');
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    db = new DatabaseSync(dbPath);
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    store[KEY] = db;
  }
  return db;
}
