import { getDb } from './db';
import type { DirectOrderRow, GearRow, MaintenanceRow, PublicUser } from './types';

export function listGear(filter: { category?: string | null; q?: string | null } = {}): GearRow[] {
  const db = getDb();
  const rows = db.prepare('SELECT id, serial_no AS serialNo, name, category, status FROM gear ORDER BY id').all() as unknown as GearRow[];
  let out = rows;
  if (filter.category) out = out.filter((g) => g.category === filter.category);
  if (filter.q) out = out.filter((g) => (g.name + ' ' + g.serialNo).includes(filter.q as string));
  return out;
}

export function listDirectOrders(): DirectOrderRow[] {
  return getDb().prepare('SELECT id, order_no AS orderNo, customer, gear_id AS gearId, start_date AS startDate, end_date AS endDate, status, note FROM direct_orders ORDER BY id').all() as unknown as DirectOrderRow[];
}

export function listMaintenance(): MaintenanceRow[] {
  return getDb().prepare('SELECT id, gear_id AS gearId, start_date AS startDate, end_date AS endDate, reason FROM maintenance ORDER BY id').all() as unknown as MaintenanceRow[];
}

export function listCategories(): string[] {
  return (getDb().prepare('SELECT DISTINCT category FROM gear ORDER BY category').all() as unknown as { category: string }[]).map((r) => r.category);
}

export function findUserByUsername(username: string): (PublicUser & { loginCode: string }) | null {
  const row = getDb().prepare('SELECT username, display_name AS name, role, login_code AS loginCode FROM users WHERE username = ?').get(username) as unknown as (PublicUser & { loginCode: string }) | undefined;
  return row ?? null;
}

export function findUserByToken(token: string): PublicUser | null {
  const row = getDb().prepare('SELECT u.username, u.display_name AS name, u.role FROM sessions s JOIN users u ON u.username = s.username WHERE s.token = ?').get(token) as unknown as PublicUser | undefined;
  return row ?? null;
}

export function createSession(token: string, username: string): void {
  getDb().prepare('INSERT INTO sessions (token, username, created_at) VALUES (?, ?, ?)').run(token, username, new Date().toISOString());
}

export function deleteSession(token: string): void {
  getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}
