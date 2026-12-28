import { getDb } from './db';
import { daysBetween } from './time';
import type { GearRow } from './types';

export interface CategoryNeed { category: string; qty: number }
export interface CategoryAvailability { category: string; qty: number; available: number; shortage: number }

function activeGear(): Array<{ id: string; category: string }> {
  return getDb().prepare("SELECT id, category FROM gear WHERE status = 'active' ORDER BY id").all() as unknown as Array<{ id: string; category: string }>;
}

/** 某一天被直属单、维修封锁或已确认预占的器材 id 集合。 */
export function blockedGearIdsOn(day: string): Set<string> {
  const db = getDb();
  const ids = new Set<string>();
  const direct = db.prepare("SELECT gear_id AS gearId FROM direct_orders WHERE status = 'confirmed' AND start_date <= ? AND end_date >= ?").all(day, day) as unknown as Array<{ gearId: string }>;
  for (const r of direct) ids.add(r.gearId);
  const maint = db.prepare('SELECT gear_id AS gearId FROM maintenance WHERE start_date <= ? AND end_date >= ?').all(day, day) as unknown as Array<{ gearId: string }>;
  for (const r of maint) ids.add(r.gearId);
  const res = db.prepare('SELECT gear_id AS gearId FROM reservation_days WHERE day = ?').all(day) as unknown as Array<{ gearId: string }>;
  for (const r of res) ids.add(r.gearId);
  return ids;
}

/** 整个区间内都空闲的器材（对每一天都没被占）。 */
export function freeGearForRange(start: string, end: string): Array<{ id: string; category: string }> {
  const days = daysBetween(start, end);
  const blocked = new Set<string>();
  for (const d of days) for (const id of blockedGearIdsOn(d)) blocked.add(id);
  return activeGear().filter((g) => !blocked.has(g.id));
}

export function availabilityForNeeds(needs: CategoryNeed[], start: string, end: string): { detail: CategoryAvailability[]; complete: boolean; shortage: number } {
  const free = freeGearForRange(start, end);
  const countByCategory = new Map<string, number>();
  for (const g of free) countByCategory.set(g.category, (countByCategory.get(g.category) ?? 0) + 1);
  const detail = needs.map((n) => {
    const available = countByCategory.get(n.category) ?? 0;
    return { category: n.category, qty: n.qty, available, shortage: Math.max(0, n.qty - available) };
  });
  const shortage = detail.reduce((s, d) => s + d.shortage, 0);
  return { detail, complete: shortage === 0, shortage };
}

export function worstDayForCategory(category: string, start: string, end: string): { day: string; available: number } {
  let worst = { day: start, available: Number.MAX_SAFE_INTEGER };
  for (const d of daysBetween(start, end)) {
    const blocked = blockedGearIdsOn(d);
    const total = activeGear().filter((g) => g.category === category && !blocked.has(g.id)).length;
    if (total < worst.available) worst = { day: d, available: total };
  }
  return worst;
}

export function parseNeeds(rows: Array<{ category: string; qty: number }>): CategoryNeed[] {
  return rows.map((r) => ({ category: r.category, qty: r.qty }));
}

export type { GearRow };
