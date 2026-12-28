import { getDb } from './db';
import { occupancyRange, shanghaiDateOf } from './time';

export interface CallSheetRow {
  sheetId: string;
  title: string;
  shootOn: string;
  loadInAt: string;
  returnAt: string;
  revision: number;
  status: string;
  needs: Array<{ category: string; qty: number }>;
}

function partnerBase(): string {
  const url = process.env.MOCK_PARTNER_URL;
  if (!url) throw new Error('MOCK_PARTNER_URL 未设置');
  return url.replace(/\/+$/, '');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPage(cursor: string | null): Promise<{ items: CallSheetRow[]; nextCursor: string | null }> {
  const base = partnerBase();
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = base + '/v1/call-sheets' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : '');
    const res = await fetch(url, { cache: 'no-store' });
    if (res.status === 429) {
      const ra = Number(res.headers.get('retry-after') || '1');
      await sleep(Math.max(0, ra) * 1000);
      continue;
    }
    if (!res.ok) throw new Error('call-sheets HTTP ' + res.status);
    return (await res.json()) as { items: CallSheetRow[]; nextCursor: string | null };
  }
  throw new Error('call-sheets retry exhausted');
}

export interface SyncResult { synced: number; pages: number; applied: number; skipped: number }

/** 从拍板分页拉全量通告并落库：按 revision 单调 upsert，旧 revision 静默跳过。 */
export async function syncCallSheets(): Promise<SyncResult> {
  const db = getDb();
  let cursor: string | null = null;
  let pages = 0;
  const all: CallSheetRow[] = [];
  do {
    const page = await fetchPage(cursor);
    pages += 1;
    all.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);

  let applied = 0;
  let skipped = 0;
  const now = new Date().toISOString();
  const get = db.prepare('SELECT revision FROM call_sheets WHERE sheet_id = ?');
  const upsert = db.prepare('INSERT INTO call_sheets (sheet_id, title, shoot_on, load_in_at, return_at, revision, status, synced_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(sheet_id) DO UPDATE SET title=excluded.title, shoot_on=excluded.shoot_on, load_in_at=excluded.load_in_at, return_at=excluded.return_at, revision=excluded.revision, status=excluded.status, synced_at=excluded.synced_at');
  const delNeeds = db.prepare('DELETE FROM call_sheet_needs WHERE sheet_id = ?');
  const insNeed = db.prepare('INSERT INTO call_sheet_needs (sheet_id, category, qty) VALUES (?, ?, ?)');

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const s of all) {
      const prev = get.get(s.sheetId) as { revision: number } | undefined;
      if (prev && s.revision < prev.revision) { skipped += 1; continue; }
      upsert.run(s.sheetId, s.title, s.shootOn, s.loadInAt, s.returnAt, s.revision, s.status, now);
      delNeeds.run(s.sheetId);
      for (const n of s.needs) insNeed.run(s.sheetId, n.category, n.qty);
      applied += 1;
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return { synced: all.length, pages, applied, skipped };
}

export function getCallSheet(sheetId: string): CallSheetRow | null {
  const db = getDb();
  const row = db.prepare('SELECT sheet_id AS sheetId, title, shoot_on AS shootOn, load_in_at AS loadInAt, return_at AS returnAt, revision, status FROM call_sheets WHERE sheet_id = ?').get(sheetId) as unknown as Omit<CallSheetRow, 'needs'> | undefined;
  if (!row) return null;
  const needs = db.prepare('SELECT category, qty FROM call_sheet_needs WHERE sheet_id = ? ORDER BY category').all(sheetId) as unknown as Array<{ category: string; qty: number }>;
  return { ...row, needs: needs.map((n) => ({ category: n.category, qty: Number(n.qty) })) };
}

export function listCallSheets(filter: { date?: string | null; category?: string | null; status?: string | null } = {}): CallSheetRow[] {
  const db = getDb();
  const rows = db.prepare('SELECT sheet_id AS sheetId, title, shoot_on AS shootOn, load_in_at AS loadInAt, return_at AS returnAt, revision, status FROM call_sheets ORDER BY sheet_id').all() as unknown as Array<Omit<CallSheetRow, 'needs'>>;
  const out: CallSheetRow[] = rows.map((r) => {
    const needs = db.prepare('SELECT category, qty FROM call_sheet_needs WHERE sheet_id = ? ORDER BY category').all(r.sheetId) as unknown as Array<{ category: string; qty: number }>;
    return { ...r, needs: needs.map((n) => ({ category: n.category, qty: Number(n.qty) })) };
  });
  return out.filter((s) => {
    if (filter.status && s.status !== filter.status) return false;
    if (filter.category && !s.needs.some((n) => n.category === filter.category)) return false;
    if (filter.date) {
      const occ = occupancyRange(s.loadInAt, s.returnAt);
      if (filter.date < occ.start || filter.date > occ.end) return false;
    }
    return true;
  });
}

export function sheetOccupancy(sheet: CallSheetRow): { start: string; end: string } {
  return occupancyRange(sheet.loadInAt, sheet.returnAt);
}

export { shanghaiDateOf };
