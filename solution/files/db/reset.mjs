import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.JINGXIA_DB_PATH || path.join(here, '..', 'data', 'jingxia.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
for (const suffix of ['', '-wal', '-shm']) {
  try { fs.rmSync(dbPath + suffix, { force: true }); } catch {}
}

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
const migDir = path.join(here, 'migrations');
for (const f of fs.readdirSync(migDir).filter((x) => x.endsWith('.sql')).sort()) {
  db.exec(fs.readFileSync(path.join(migDir, f), 'utf8'));
}

const readSeed = (name) => JSON.parse(fs.readFileSync(path.join(here, 'seed', name), 'utf8'));
const gear = readSeed('gear.json');
const kits = readSeed('kits.json');
const directOrders = readSeed('direct-orders.json');
const maintenance = readSeed('maintenance.json');
const users = readSeed('users.json');
const callSheets = readSeed('call-sheets.json');

const insUser = db.prepare('INSERT INTO users (username, display_name, role, login_code) VALUES (?, ?, ?, ?)');
for (const u of users) insUser.run(u.username, u.name, u.role, u.loginCode);

const insGear = db.prepare('INSERT INTO gear (id, serial_no, name, category, status) VALUES (?, ?, ?, ?, ?)');
for (const g of gear) insGear.run(g.id, g.serialNo, g.name, g.category, g.status);

const insKit = db.prepare('INSERT INTO kits (code, name) VALUES (?, ?)');
const insKitItem = db.prepare('INSERT INTO kit_items (kit_code, category, qty) VALUES (?, ?, ?)');
for (const k of kits) { insKit.run(k.code, k.name); for (const it of k.items) insKitItem.run(k.code, it.category, it.qty); }

const insOrder = db.prepare('INSERT INTO direct_orders (id, order_no, customer, gear_id, start_date, end_date, status, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
for (const o of directOrders) insOrder.run(o.id, o.orderNo, o.customer, o.gearId, o.startDate, o.endDate, o.status, o.note || '');

const insMaint = db.prepare('INSERT INTO maintenance (id, gear_id, start_date, end_date, reason) VALUES (?, ?, ?, ?, ?)');
for (const m of maintenance) insMaint.run(m.id, m.gearId, m.startDate, m.endDate, m.reason);


const insSheet = db.prepare('INSERT INTO call_sheets (sheet_id, title, shoot_on, load_in_at, return_at, revision, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
const insNeed = db.prepare('INSERT INTO call_sheet_needs (sheet_id, category, qty) VALUES (?, ?, ?)');
for (const s of callSheets) { insSheet.run(s.sheetId, s.title, s.shootOn, s.loadInAt, s.returnAt, s.revision, s.status); for (const n of s.needs) insNeed.run(s.sheetId, n.category, n.qty); }

db.close();
console.log(JSON.stringify({ gear: gear.length, kits: kits.length, directOrders: directOrders.length, maintenance: maintenance.length, callSheets: callSheets.length, users: users.length }));
