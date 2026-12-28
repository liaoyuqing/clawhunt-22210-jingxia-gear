const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

/** 把带 +00:00 的时间戳换算成 Asia/Shanghai 的日历日 YYYY-MM-DD。 */
export function shanghaiDateOf(iso: string): string {
  return new Date(Date.parse(iso) + SHANGHAI_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, delta: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

/** 占用区间 = 装车日（loadInAt 的 Asia/Shanghai 日）前 1 天 至 还回日（returnAt 的 Asia/Shanghai 日）后 1 天，首尾含。 */
export function occupancyRange(loadInAt: string, returnAt: string): { start: string; end: string } {
  return {
    start: addDays(shanghaiDateOf(loadInAt), -1),
    end: addDays(shanghaiDateOf(returnAt), 1),
  };
}
