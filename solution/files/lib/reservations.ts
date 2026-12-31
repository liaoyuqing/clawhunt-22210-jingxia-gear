import { createHash, randomUUID } from 'node:crypto';
import { getDb } from './db';
import { availabilityForNeeds, freeGearForRange, type CategoryNeed } from './availability';
import { occupancyRange } from './time';
import { getCallSheet } from './call-sheets';

export interface ReservationRow {
  id: string;
  sheetId: string;
  sheetRevision: number;
  status: string;
  createdBy: string;
  createdAt: string;
  confirmedAt: string | null;
  cancelledAt: string | null;
  note: string;
}

export interface ReservationItem { category: string; qty: number }
export interface ReservationDay { gearId: string; day: string }

export class HttpError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function hashRequest(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function canonicalRequest(value: unknown): string {
  return JSON.stringify(value);
}

interface IdemRow { key: string; endpoint: string; requestHash: string; statusCode: number; responseText: string }

// 幂等键全局唯一（idempotency_keys.key 为主键）：按 key 查已有记录，由调用方比对端点与请求指纹。
export function findIdempotency(key: string): IdemRow | null {
  const row = getDb().prepare('SELECT key, endpoint, request_hash AS requestHash, status_code AS statusCode, response_text AS responseText FROM idempotency_keys WHERE key = ?').get(key) as unknown as IdemRow | undefined;
  return row ?? null;
}

export function saveIdempotency(key: string, endpoint: string, requestHash: string, statusCode: number, responseText: string): void {
  getDb().prepare('INSERT OR REPLACE INTO idempotency_keys (key, endpoint, request_hash, status_code, response_text, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(key, endpoint, requestHash, statusCode, responseText, new Date().toISOString());
}

export function requestHashOf(payload: unknown): string { return hashRequest(payload); }

export function getReservation(id: string): (ReservationRow & { items: ReservationItem[]; days: ReservationDay[] }) | null {
  const db = getDb();
  const row = db.prepare('SELECT id, sheet_id AS sheetId, sheet_revision AS sheetRevision, status, created_by AS createdBy, created_at AS createdAt, confirmed_at AS confirmedAt, cancelled_at AS cancelledAt, note FROM reservations WHERE id = ?').get(id) as unknown as ReservationRow | undefined;
  if (!row) return null;
  const items = db.prepare('SELECT category, qty FROM reservation_items WHERE reservation_id = ? ORDER BY category').all(id) as unknown as ReservationItem[];
  const days = db.prepare('SELECT gear_id AS gearId, day FROM reservation_days WHERE reservation_id = ? ORDER BY day, gear_id').all(id) as unknown as ReservationDay[];
  return { ...row, items: items.map((i) => ({ category: i.category, qty: Number(i.qty) })), days: days.map((d) => ({ gearId: d.gearId, day: d.day })) };
}

export interface ReservationView extends ReservationRow { items: ReservationItem[]; days: ReservationDay[] }

export function createDraftReservation(sheetId: string, username: string): ReservationView {
  const db = getDb();
  const sheet = getCallSheet(sheetId);
  if (!sheet) throw new HttpError(404, 'NOT_FOUND', '通告不存在');
  const id = 'RSV-' + randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO reservations (id, sheet_id, sheet_revision, status, created_by, created_at, note) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, sheetId, sheet.revision, 'draft', username, now, '');
    for (const n of sheet.needs) db.prepare('INSERT INTO reservation_items (reservation_id, category, qty) VALUES (?, ?, ?)').run(id, n.category, n.qty);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return getReservation(id)!;
}

function allocateGear(needs: CategoryNeed[], start: string, end: string): Array<{ gearId: string; day: string }> | null {
  const free = freeGearForRange(start, end);
  const byCat = new Map<string, string[]>();
  for (const g of free) { if (!byCat.has(g.category)) byCat.set(g.category, []); byCat.get(g.category)!.push(g.id); }
  const allocations: Array<{ gearId: string; day: string }> = [];
  const allDays: string[] = [];
  { let cur = start; while (cur <= end) { allDays.push(cur); cur = nextDay(cur); } }
  for (const n of needs) {
    const pool = byCat.get(n.category) ?? [];
    if (pool.length < n.qty) return null;
    const chosen = pool.slice(0, n.qty);
    for (const gearId of chosen) for (const day of allDays) allocations.push({ gearId, day });
  }
  return allocations;
}

function nextDay(d: string): string { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }

export function confirmReservation(id: string): ReservationView {
  const db = getDb();
  const current = getReservation(id);
  if (!current) throw new HttpError(404, 'NOT_FOUND', '预占不存在');
  if (current.status !== 'draft') throw new HttpError(409, 'CONFLICT', '预占不是草稿状态', { status: current.status });
  const sheet = getCallSheet(current.sheetId);
  if (!sheet) throw new HttpError(404, 'NOT_FOUND', '通告不存在');
  if (sheet.revision !== current.sheetRevision) throw new HttpError(409, 'VERSION_CONFLICT', '通告 revision 已变化', { sheetRevision: sheet.revision, reservationRevision: current.sheetRevision });
  const occ = occupancyRange(sheet.loadInAt, sheet.returnAt);
  const needs = current.items;
  const avail = availabilityForNeeds(needs, occ.start, occ.end);
  if (!avail.complete) throw new HttpError(409, 'CONFLICT', '齐套不足', { shortage: avail.shortage, detail: avail.detail });

  db.exec('BEGIN IMMEDIATE');
  try {
    const fresh = db.prepare('SELECT status FROM reservations WHERE id = ?').get(id) as { status: string } | undefined;
    if (!fresh || fresh.status !== 'draft') throw new HttpError(409, 'CONFLICT', '预占状态已变化');
    const alloc = allocateGear(needs, occ.start, occ.end);
    if (!alloc) throw new HttpError(409, 'CONFLICT', '齐套不足（事务内重查）');
    const insDay = db.prepare('INSERT INTO reservation_days (reservation_id, gear_id, day) VALUES (?, ?, ?)');
    for (const a of alloc) insDay.run(id, a.gearId, a.day);
    db.prepare("UPDATE reservations SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    if (e instanceof HttpError) throw e;
    const msg = String((e as Error).message || e);
    if (/UNIQUE|constraint/i.test(msg)) throw new HttpError(409, 'CONFLICT', '同日已有确认预占', { reason: msg });
    throw e;
  }
  return getReservation(id)!;
}

export function cancelReservation(id: string): ReservationView {
  const db = getDb();
  const cur = getReservation(id);
  if (!cur) throw new HttpError(404, 'NOT_FOUND', '预占不存在');
  if (cur.status === 'cancelled') return cur;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare("UPDATE reservations SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    if (cur.status === 'confirmed') db.prepare('DELETE FROM reservation_days WHERE reservation_id = ?').run(id);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return getReservation(id)!;
}