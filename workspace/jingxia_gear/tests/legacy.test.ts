import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const root = path.resolve(__dirname, '..');

function freshDb(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingxia-test-'));
  const dbPath = path.join(dir, 'jingxia.db');
  execFileSync(process.execPath, [path.join(root, 'db', 'reset.mjs')], { env: { ...process.env, JINGXIA_DB_PATH: dbPath } });
  return dbPath;
}

describe('legacy seeded data', () => {
  it('seeds 18 gear, 7 direct orders, 2 maintenance', () => {
    const dbPath = freshDb();
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(dbPath);
    expect((db.prepare('SELECT count(*) AS n FROM gear').get() as { n: number }).n).toBe(18);
    expect((db.prepare('SELECT count(*) AS n FROM direct_orders').get() as { n: number }).n).toBe(7);
    expect((db.prepare('SELECT count(*) AS n FROM maintenance').get() as { n: number }).n).toBe(2);
    db.close();
  });

  it('seeds 2 kits with the promised composition', () => {
    const dbPath = freshDb();
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(dbPath);
    const rows = db.prepare('SELECT kit_code AS code, category, qty FROM kit_items ORDER BY kit_code, category').all() as Array<{ code: string; category: string; qty: number }>;
    const a = rows.filter((r) => r.code === 'A').map((r) => r.category + ':' + r.qty).sort();
    expect(a).toEqual(['机身:1', '镜头:1', '电池:2'].sort());
    db.close();
  });

  it('all serial numbers are unique', () => {
    const dbPath = freshDb();
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(dbPath);
    const rows = db.prepare('SELECT serial_no AS s FROM gear').all() as Array<{ s: string }>;
    expect(new Set(rows.map((r) => r.s)).size).toBe(18);
    db.close();
  });
});
