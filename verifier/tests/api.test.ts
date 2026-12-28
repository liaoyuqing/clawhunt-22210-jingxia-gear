import { describe, it, expect, beforeAll } from 'vitest';
import { Session, partner, syncAs, APP, PARTNER } from './helpers';

let assistant: Session;
let keeper: Session;
let viewer: Session;
let anon: Session;

beforeAll(async () => {
  await partner('/_reset', {});
  assistant = await new Session().login('assistant-1', 'assist-1001');
  keeper = await new Session().login('keeper-1', 'keeper-2001');
  viewer = await new Session().login('viewer-1', 'viewer-3001');
  anon = new Session();
  const r = await syncAs(assistant);
  expect(r.status).toBe(200);
});

describe('AC3-1 两页 cursor 无重漏', () => {
  it('sync 走 2 页 11 条', async () => {
    const r = await syncAs(assistant);
    expect(r.status).toBe(200);
    expect(r.body.synced).toBe(11);
    expect(r.body.pages).toBe(2);
  });
  it('本地列表 11 条且 sheetId 唯一', async () => {
    const r = await keeper.json('/api/v1/call-sheets');
    expect(r.status).toBe(200);
    const ids = r.body.items.map((x: any) => x.sheetId);
    expect(ids.length).toBe(11);
    expect(new Set(ids).size).toBe(11);
  });
});

describe('AC3-2 +00:00 转 Asia/Shanghai 日与占用区间', () => {
  it('PK-001 的 UTC 时间跨日后占用区间按上海日算', async () => {
    const r = await keeper.json('/api/v1/call-sheets/PK-001');
    expect(r.status).toBe(200);
    expect(r.body.occupancy).toEqual({ start: '2027-01-07', end: '2027-01-10' });
  });
  it('占用区间包含还回日后 1 天', async () => {
    const r = await keeper.json('/api/v1/call-sheets/PK-002');
    expect(r.body.occupancy.end).toBe('2027-01-14');
  });
});

describe('AC3-3 套机齐套与缺件数', () => {
  it('PK-001 齐套 shortage 0', async () => {
    const r = await keeper.json('/api/v1/call-sheets/PK-001');
    expect(r.body.complete).toBe(true);
    expect(r.body.shortage).toBe(0);
  });
  it('PK-005 缺件 1（监视器被维修/直属单占用后只剩 1）', async () => {
    const r = await keeper.json('/api/v1/call-sheets/PK-005');
    expect(r.body.complete).toBe(false);
    expect(r.body.shortage).toBe(1);
  });
});

describe('AC3-4 前后 1 天边界与直属单/维修回归', () => {
  it('PK-001 可用量扣维修与直属单：机身 4（6−G-04−G-01）', async () => {
    const r = await keeper.json('/api/v1/call-sheets/PK-001');
    const row = r.body.availability.find((d: any) => d.category === '机身');
    expect(row.available).toBe(4);
  });
  it('旧 /api/gear 与 /api/orders 回归', async () => {
    const g = await keeper.json('/api/gear');
    expect(g.status).toBe(200);
    expect(g.body.total).toBe(18);
    const o = await keeper.json('/api/orders');
    expect(o.body.orders.length).toBe(7);
    expect(o.body.maintenance.length).toBe(2);
  });
});

describe('AC3-5 429 按 Retry-After 重试同页不重复不跳页', () => {
  it('第 1 次 429 后重试仍拿到完整 11 条', async () => {
    await partner('/_control/throttle', { next: 1 });
    const r = await syncAs(assistant);
    expect(r.status).toBe(200);
    expect(r.body.synced).toBe(11);
    expect(r.body.pages).toBe(2);
    const stats = await partner('/_stats');
    const statuses = stats.body.log.slice(-5).map((x: any) => x.status);
    expect(statuses.includes(429)).toBe(true);
  });
});

describe('AC3-6 改期与取消', () => {
  it('高 revision 可减量更新', async () => {
    await partner('/_control/reschedule', { sheetId: 'PK-002', revision: 2, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }] });
    const s = await syncAs(assistant);
    expect(s.status).toBe(200);
    const d = await keeper.json('/api/v1/call-sheets/PK-002');
    expect(d.body.sheet.revision).toBe(2);
    expect(d.body.sheet.needs.length).toBe(2);
  });
  it('取消只改状态', async () => {
    await partner('/_control/cancel', { sheetId: 'PK-004' });
    await syncAs(assistant);
    const d = await keeper.json('/api/v1/call-sheets/PK-004');
    expect(d.body.sheet.status).toBe('cancelled');
  });
});

describe('AC3-7 乱序低 revision 不覆盖高版', () => {
  it('replay 旧 revision 1 不覆盖 PK-003 的 2', async () => {
    await partner('/_control/reschedule', { sheetId: 'PK-003', revision: 2, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }] });
    await syncAs(assistant);
    await partner('/_control/replay-old', { sheetId: 'PK-003' });
    const s = await syncAs(assistant);
    expect(s.status).toBe(200);
    const d = await keeper.json('/api/v1/call-sheets/PK-003');
    expect(d.body.sheet.revision).toBe(2);
    expect(d.body.sheet.needs.length).toBe(2);
    await partner('/_control/replay-clear', {});
  });
});

describe('AC3-8 幂等：同键同体返原结果，异体 409', () => {
  let first: any;
  it('同键同体两次返同一 reservation', async () => {
    const header = { 'content-type': 'application/json', 'idempotency-key': 'verify-key-001' };
    const a = await assistant.json('/api/v1/reservations', { method: 'POST', headers: header, body: JSON.stringify({ sheetId: 'PK-006' }) });
    const b = await assistant.json('/api/v1/reservations', { method: 'POST', headers: header, body: JSON.stringify({ sheetId: 'PK-006' }) });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.reservation.id).toBe(a.body.reservation.id);
    first = a.body.reservation;
  });
  it('同键异体 409 IDEMPOTENCY_CONFLICT', async () => {
    const header = { 'content-type': 'application/json', 'idempotency-key': 'verify-key-001' };
    const c = await assistant.json('/api/v1/reservations', { method: 'POST', headers: header, body: JSON.stringify({ sheetId: 'PK-007' }) });
    expect(c.status).toBe(409);
    expect(c.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
  });
  it('缺 Idempotency-Key 400', async () => {
    const c = await assistant.json('/api/v1/reservations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sheetId: 'PK-006' }) });
    expect(c.status).toBe(400);
  });
});

describe('AC3-9 并发确认一成一 409', () => {
  it('两个库管并发确认同一稿：一人 200，一人 409', async () => {
    const create = await assistant.json('/api/v1/reservations', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': 'verify-key-conf-001' }, body: JSON.stringify({ sheetId: 'PK-007' }) });
    expect(create.status).toBe(201);
    const id = create.body.reservation.id;
    const h = (k: string) => ({ 'content-type': 'application/json', 'idempotency-key': k });
    const [a, b] = await Promise.all([
      keeper.json('/api/v1/reservations/' + id + '/confirm', { method: 'POST', headers: h('conf-1') }),
      keeper.json('/api/v1/reservations/' + id + '/confirm', { method: 'POST', headers: h('conf-2') }),
    ]);
    const codes = [a.status, b.status].sort();
    expect(codes).toEqual([200, 409]);
    const win = a.status === 200 ? a : b;
    expect(win.body.reservation.status).toBe('confirmed');
    const after = await keeper.json('/api/v1/reservations/' + id);
    expect(after.body.reservation.status).toBe('confirmed');
  });
});

describe('AC3-10 权限：未登录 401、越权 403', () => {
  it('未登录读接口 401', async () => {
    const r = await anon.json('/api/v1/call-sheets');
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe('AUTH_REQUIRED');
  });
  it('viewer 写操作 403', async () => {
    const r = await viewer.json('/api/v1/shoots/sync', { method: 'POST' });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('FORBIDDEN');
  });
  it('assistant 确认 403，keeper 同步 403', async () => {
    const create = await assistant.json('/api/v1/reservations', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': 'verify-key-perm-001' }, body: JSON.stringify({ sheetId: 'PK-008' }) });
    const id = create.body.reservation.id;
    const a = await assistant.json('/api/v1/reservations/' + id + '/confirm', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': 'perm-1' } });
    expect(a.status).toBe(403);
    const k = await keeper.json('/api/v1/shoots/sync', { method: 'POST' });
    expect(k.status).toBe(403);
  });
});
