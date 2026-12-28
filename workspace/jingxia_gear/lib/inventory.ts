import type { DirectOrderRow, MaintenanceRow } from './types';

export function dateOnlyToDay(date: string): number {
  return Math.floor(new Date(date + 'T00:00:00Z').getTime() / 86400000);
}

export function dayToString(day: number): string {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return dateOnlyToDay(aStart) <= dateOnlyToDay(bEnd) && dateOnlyToDay(bStart) <= dateOnlyToDay(aEnd);
}

/** 旧规则：某天某类别的可用量 = 总数 − 当日直属单占用（尚未扣维修，无缓冲）。 */
export function basicAvailableByCategory(gear: { id: string; category: string; status: string }[], orders: DirectOrderRow[], category: string, date: string): number {
  const inCategory = gear.filter((g) => g.category === category && g.status === 'active');
  const busy = new Set(orders.filter((o) => o.status === 'confirmed' && overlaps(o.startDate, o.endDate, date, date)).map((o) => o.gearId));
  return inCategory.filter((g) => !busy.has(g.id)).length;
}

export function maintenanceOn(maintenance: MaintenanceRow[], date: string): MaintenanceRow[] {
  return maintenance.filter((m) => overlaps(m.startDate, m.endDate, date, date));
}
