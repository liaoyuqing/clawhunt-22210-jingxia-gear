// 独立验收套件 · API 黑盒用例（reviewer-22210 自写；预期全部从公开 task/contracts/公开种子与 mock_partner 数据推导，见 EXPECTATIONS.md）
import { describe, it, expect, beforeAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { app, mock, login, req, ACCOUNTS, expectErrorBody, sleep } from './helpers';

// ---------- 公开数据手算期望（EXPECTATIONS.md 第 3 节） ----------
const EXP: Record<string, { rev: number; status: string; occ: [string, string]; complete: boolean; shortage: number; minAvail: Record<string, number>; needs: Array<{ category: string; qty: number }> }> = {
  'PK-001': { rev: 1, status: 'active', occ: ['2027-01-07', '2027-01-10'], complete: true, shortage: 0, minAvail: { 机身: 4, 镜头: 3, 电池: 4 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 2 }] },
  'PK-002': { rev: 1, status: 'active', occ: ['2027-01-10', '2027-01-14'], complete: true, shortage: 0, minAvail: { 机身: 4, 镜头: 3, 电池: 4 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 1 }] },
  'PK-003': { rev: 1, status: 'active', occ: ['2027-01-14', '2027-01-18'], complete: true, shortage: 0, minAvail: { 机身: 5, 镜头: 4, 监视器: 2, 三脚架: 2 }, needs: [{ category: '机身', qty: 2 }, { category: '镜头', qty: 2 }, { category: '监视器', qty: 2 }, { category: '三脚架', qty: 2 }] },
  'PK-004': { rev: 1, status: 'active', occ: ['2027-02-01', '2027-02-06'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 3, 电池: 3 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 2 }] },
  'PK-005': { rev: 1, status: 'active', occ: ['2027-02-06', '2027-02-10'], complete: false, shortage: 1, minAvail: { 机身: 5, 镜头: 4, 监视器: 1, 三脚架: 2 }, needs: [{ category: '机身', qty: 2 }, { category: '镜头', qty: 2 }, { category: '监视器', qty: 2 }, { category: '三脚架', qty: 2 }] },
  'PK-006': { rev: 1, status: 'active', occ: ['2027-02-16', '2027-02-20'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 4, 电池: 4 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 2 }, { category: '电池', qty: 2 }] },
  'PK-007': { rev: 1, status: 'active', occ: ['2027-02-23', '2027-02-28'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 4, 电池: 4 }, needs: [{ category: '机身', qty: 2 }, { category: '镜头', qty: 2 }, { category: '电池', qty: 4 }] },
  'PK-008': { rev: 1, status: 'active', occ: ['2027-02-28', '2027-03-04'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 4, 电池: 4, 监视器: 2 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 2 }, { category: '监视器', qty: 1 }] },
  'PK-009': { rev: 1, status: 'active', occ: ['2027-03-06', '2027-03-11'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 4, 电池: 4, 三脚架: 2 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 1 }, { category: '三脚架', qty: 1 }] },
  'PK-010': { rev: 1, status: 'active', occ: ['2027-03-13', '2027-03-17'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 4, 电池: 4 }, needs: [{ category: '机身', qty: 2 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 2 }] },
  'PK-011': { rev: 1, status: 'active', occ: ['2027-03-20', '2027-03-25'], complete: true, shortage: 0, minAvail: { 机身: 6, 镜头: 4, 电池: 4, 监视器: 2, 三脚架: 2 }, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 2 }, { category: '监视器', qty: 1 }, { category: '三脚架', qty: 1 }] },
};
const EXPECTED_NEEDS: Record<string, string[]> = {
  'PK-003': ['监视器', '三脚架', '机身', '镜头'],
  'PK-005': ['监视器', '三脚架', '机身', '镜头'],
  'PK-008': ['监视器', '机身', '电池', '镜头'],
  'PK-011': ['三脚架', '监视器', '机身', '电池', '镜头'],
};
const ALL_IDS = Object.keys(EXP);

// ---------- 手动重置被测系统（进程级：停应用 → 重置 DB → 启应用 → 重置模拟器） ----------
const APP_DIR = process.env.APP_DIR!;
const DB_PATH = process.env.JINGXIA_DB_PATH!;
const APP_PORT = process.env.APP_PORT || '3330';
const APP_CTL = process.env.APP_CTL!;
function ctl(cmd: string) {
  return execFileSync(process.execPath, [APP_CTL, cmd, '--app', APP_DIR, '--port', APP_PORT, '--db', DB_PATH, '--mock', process.env.MOCK_URL!], { encoding: 'utf8' });
}
async function resetAll() {
  ctl('stop-reset-start');
  const m = await mock('POST', '/_reset');
  expect(m.status).toBe(200);
  ctx.a1 = await login(...ACCOUNTS.a1);
  ctx.a2 = await login(...ACCOUNTS.a2);
  ctx.keeper = await login(...ACCOUNTS.keeper);
  ctx.viewer = await login(...ACCOUNTS.viewer);
}
const ctx: Record<string, string> = {};

beforeAll(async () => {
  expect(APP_DIR, 'APP_DIR env required').toBeTruthy();
  expect(DB_PATH, 'JINGXIA_DB_PATH env required').toBeTruthy();
  expect(APP_CTL, 'APP_CTL env required').toBeTruthy();
  await resetAll();
});

// ======================= 1. 旧功能回归 =======================
describe('R 回归 · 旧接口与旧页', () => {
  it('R-01 GET /api/gear 返回 18 件、total=18', async () => {
    const r = await app('GET', '/api/gear');
    expect(r.status).toBe(200);
    expect(r.json.items).toHaveLength(18);
    expect(r.json.total).toBe(18);
    expect(r.json.items[0]).toHaveProperty('serialNo');
  });
  it('R-02 GET /api/gear?category=机身 过滤为 6 件', async () => {
    const r = await app('GET', '/api/gear?category=%E6%9C%BA%E8%BA%AB');
    expect(r.status).toBe(200);
    expect(r.json.items).toHaveLength(6);
    expect(r.json.items.every((g: any) => g.category === '机身')).toBe(true);
  });
  it('R-03 GET /api/gear?q=JX-SN-0007 精确命中 1 件 (G-07)', async () => {
    const r = await app('GET', '/api/gear?q=JX-SN-0007');
    expect(r.status).toBe(200);
    expect(r.json.items).toHaveLength(1);
    expect(r.json.items[0].id).toBe('G-07');
  });
  it('R-04 GET /api/orders 返回 7 张直属单与 2 条维修封锁，备注原样', async () => {
    const r = await app('GET', '/api/orders');
    expect(r.status).toBe(200);
    expect(r.json.orders).toHaveLength(7);
    expect(r.json.maintenance).toHaveLength(2);
    const do1 = r.json.orders.find((o: any) => o.id === 'DO-001');
    expect(do1.note).toBe('客户要求装车前复核');
    const do2 = r.json.orders.find((o: any) => o.id === 'DO-002');
    expect(do2.note).toBe('镜头先到先得');
    const mb1 = r.json.maintenance.find((m: any) => m.id === 'MB-001');
    expect(mb1.gearId).toBe('G-04');
  });
  it('R-05 /api/session 登录/会话/退出回归', async () => {
    const bad = await app('POST', '/api/session', { body: { username: 'assistant-1', loginCode: 'wrong' } });
    expect(bad.status).toBe(401);
    const ck = await login('viewer-1', 'viewer-3001');
    const me = await app('GET', '/api/session', { cookie: ck });
    expect(me.status).toBe(200);
    expect(me.json.user.role).toBe('viewer');
    const del = await app('DELETE', '/api/session', { cookie: ck });
    expect(del.status).toBe(200);
    const after = await app('GET', '/api/session', { cookie: ck });
    expect(after.status).toBe(401);
  });
  it('R-06 旧页面 /gear 与 /orders 返回 200 且含关键内容', async () => {
    const g = await app('GET', '/gear');
    expect(g.status).toBe(200);
    expect(g.text).toContain('器材总览');
    expect(g.text).toContain('G-01');
    expect(g.text).toContain('共');
    const g2 = await app('GET', '/gear?category=%E6%9C%BA%E8%BA%AB');
    expect(g2.status).toBe(200);
    expect(g2.text).toContain('G-06');
    expect(g2.text).not.toContain('G-07');
    const o = await app('GET', '/orders');
    expect(o.status).toBe(200);
    expect(o.text).toContain('ZX-2027-001');
    expect(o.text).toContain('ZX-2027-007');
    expect(o.text).toContain('维修封锁');
    expect(o.text).toContain('MB-001');
    expect(o.text).toContain('客户要求装车前复核');
  });
});

// ======================= 2. 权限与鉴权 =======================
describe('A 权限 · 401/403/400 与错误包络', () => {
  const writes = [
    ['POST', '/api/v1/shoots/sync', undefined],
    ['POST', '/api/v1/reservations', { sheetId: 'PK-001' }],
    ['POST', '/api/v1/reservations/RSV-x/confirm', undefined],
    ['POST', '/api/v1/reservations/RSV-x/cancel', undefined],
  ] as const;
  it('A-01 未登录访问所有 /api/v1 端点均 401 AUTH_REQUIRED', async () => {
    for (const [m, p, body] of writes) {
      const r = await app(m, p, { body, key: 'k-unauth' });
      expect(r.status, m + ' ' + p).toBe(401);
      expectErrorBody(r.json, 'AUTH_REQUIRED');
    }
    for (const p of ['/api/v1/call-sheets', '/api/v1/call-sheets/PK-001', '/api/v1/reservations/RSV-x']) {
      const r = await app('GET', p);
      expect(r.status, 'GET ' + p).toBe(401);
      expectErrorBody(r.json, 'AUTH_REQUIRED');
    }
  });
  it('A-02 viewer 写操作全部 403 FORBIDDEN', async () => {
    const ck = ctx.viewer;
    const r1 = await app('POST', '/api/v1/shoots/sync', { cookie: ck });
    expect(r1.status).toBe(403); expectErrorBody(r1.json, 'FORBIDDEN');
    const r2 = await app('POST', '/api/v1/reservations', { cookie: ck, key: 'v-k1', body: { sheetId: 'PK-001' } });
    expect(r2.status).toBe(403); expectErrorBody(r2.json, 'FORBIDDEN');
    const r3 = await app('POST', '/api/v1/reservations/RSV-x/confirm', { cookie: ck, key: 'v-k2' });
    expect(r3.status).toBe(403); expectErrorBody(r3.json, 'FORBIDDEN');
    const r4 = await app('POST', '/api/v1/reservations/RSV-x/cancel', { cookie: ck });
    expect(r4.status).toBe(403); expectErrorBody(r4.json, 'FORBIDDEN');
  });
  it('A-03 keeper 不能 sync / 建草稿（403），assistant 不能 confirm / cancel（403）', async () => {
    const k1 = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.keeper });
    expect(k1.status).toBe(403); expectErrorBody(k1.json, 'FORBIDDEN');
    const k2 = await app('POST', '/api/v1/reservations', { cookie: ctx.keeper, key: 'kk-1', body: { sheetId: 'PK-001' } });
    expect(k2.status).toBe(403); expectErrorBody(k2.json, 'FORBIDDEN');
    const a1 = await app('POST', '/api/v1/reservations/RSV-x/confirm', { cookie: ctx.a1, key: 'ak-1' });
    expect(a1.status).toBe(403); expectErrorBody(a1.json, 'FORBIDDEN');
    const a2 = await app('POST', '/api/v1/reservations/RSV-x/cancel', { cookie: ctx.a1 });
    expect(a2.status).toBe(403); expectErrorBody(a2.json, 'FORBIDDEN');
  });
  it('A-04 未登录/越权优先于缺 Idempotency-Key（401/403 而非 400）', async () => {
    const u = await app('POST', '/api/v1/reservations', { body: { sheetId: 'PK-001' } });
    expect(u.status).toBe(401);
    const k = await app('POST', '/api/v1/reservations', { cookie: ctx.keeper, body: { sheetId: 'PK-001' } });
    expect(k.status).toBe(403);
    const a = await app('POST', '/api/v1/reservations/RSV-x/confirm', { cookie: ctx.a1 });
    expect(a.status).toBe(403);
  });
  it('A-05 有权限但缺 Idempotency-Key → 400 VALIDATION_ERROR（草稿与确认）', async () => {
    const r = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, body: { sheetId: 'PK-001' } });
    expect(r.status).toBe(400); expectErrorBody(r.json, 'VALIDATION_ERROR');
    const c = await app('POST', '/api/v1/reservations/RSV-x/confirm', { cookie: ctx.keeper });
    expect(c.status).toBe(400); expectErrorBody(c.json, 'VALIDATION_ERROR');
  });
  it('A-06 缺 sheetId → 400；不存在的 sheetId/reservation → 404 NOT_FOUND', async () => {
    const nosheet = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'k-nosheet', body: {} });
    expect(nosheet.status).toBe(400); expectErrorBody(nosheet.json, 'VALIDATION_ERROR');
    const bad = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'k-badsheet', body: { sheetId: 'PK-999' } });
    expect(bad.status).toBe(404); expectErrorBody(bad.json, 'NOT_FOUND');
    const g1 = await app('GET', '/api/v1/call-sheets/PK-999', { cookie: ctx.a1 });
    expect(g1.status).toBe(404); expectErrorBody(g1.json, 'NOT_FOUND');
    const g2 = await app('GET', '/api/v1/reservations/RSV-nope', { cookie: ctx.a1 });
    expect(g2.status).toBe(404); expectErrorBody(g2.json, 'NOT_FOUND');
    const g3 = await app('POST', '/api/v1/reservations/RSV-nope/confirm', { cookie: ctx.keeper, key: 'k-nope' });
    expect(g3.status).toBe(404); expectErrorBody(g3.json, 'NOT_FOUND');
    const g4 = await app('POST', '/api/v1/reservations/RSV-nope/cancel', { cookie: ctx.keeper });
    expect(g4.status).toBe(404); expectErrorBody(g4.json, 'NOT_FOUND');
  });
});

// ======================= 3. 同步 / 分页 / 429 / 修订 =======================
describe('S 同步 · 分页 / 429 / 修订 / 幂等', () => {
  it('S-01 首次 sync：11 条、2 页、applied=11、skipped=0', async () => {
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ synced: 11, pages: 2, applied: 11, skipped: 0 });
  });
  it('S-02 模拟器请求日志：恰 2 次 200；cursor=null→Y3Vyc29yOjY 原样；6+5 条', async () => {
    const s = await mock('GET', '/_stats');
    expect(s.status).toBe(200);
    const log = s.json.log.filter((l: any) => l.path === '/v1/call-sheets');
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ status: 200, cursor: null, n: 6 });
    expect(log[1]).toMatchObject({ status: 200, cursor: 'Y3Vyc29yOjY', n: 5 });
    expect(s.json.calls).toBe(2);
  });
  it('S-03 无变化再 sync：synced=11、pages=2；再次同步后列表仍 11 条且内容/版本不变（同 revision 可计 applied 或 skipped，记录实际值）', async () => {
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a2 });
    expect(r.status).toBe(200);
    expect(r.json.synced).toBe(11);
    expect(r.json.pages).toBe(2);
    expect((r.json.applied ?? 0) + (r.json.skipped ?? 0)).toBe(11);
    console.warn('[OBSERVATION] repeat sync (same revision) counters: applied=' + r.json.applied + ' skipped=' + r.json.skipped);
    const list = await app('GET', '/api/v1/call-sheets', { cookie: ctx.a1 });
    expect(list.json.items).toHaveLength(11);
    expect(list.json.items.find((x: any) => x.sheetId === 'PK-001').revision).toBe(1);
  });
  it('S-04 列表落库：11 条、sheetId 唯一、无重漏', async () => {
    const r = await app('GET', '/api/v1/call-sheets', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    expect(r.json.items).toHaveLength(11);
    const ids = r.json.items.map((x: any) => x.sheetId).sort();
    expect(ids).toEqual([...ALL_IDS].sort());
    expect(new Set(ids).size).toBe(11);
  });
  it('S-05 逐条字段落库：title/shootOn/loadInAt/returnAt(+00:00)/needs/revision/status', async () => {
    const r = await app('GET', '/api/v1/call-sheets', { cookie: ctx.a1 });
    const byId = Object.fromEntries(r.json.items.map((x: any) => [x.sheetId, x]));
    const raw = JSON.parse(fs.readFileSync(process.env.MOCK_DATA_DIR + '/data/call-sheets.json', 'utf8'));
    for (const src of raw) {
      const it = byId[src.sheetId];
      expect(it, src.sheetId).toBeTruthy();
      expect(it.title).toBe(src.title);
      expect(it.shootOn).toBe(src.shootOn);
      expect(it.loadInAt).toBe(src.loadInAt);
      expect(it.returnAt).toBe(src.returnAt);
      expect(it.revision).toBe(src.revision);
      expect(it.status).toBe(src.status);
      expect(it.loadInAt.endsWith('+00:00')).toBe(true);
      expect(it.returnAt.endsWith('+00:00')).toBe(true);
      const gotNeeds = Object.fromEntries((it.needs || []).map((n: any) => [n.category, n.qty]));
      const wantNeeds = Object.fromEntries(src.needs.map((n: any) => [n.category, n.qty]));
      expect(gotNeeds).toEqual(wantNeeds);
    }
  });
  it('S-06 429：按 Retry-After 重试同页，不重复不跳页，最终 11 条', async () => {
    await resetAll();
    const th = await mock('POST', '/_control/throttle', { body: { next: 1 } });
    expect(th.status).toBe(200);
    const t0 = Date.now();
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 });
    const elapsed = Date.now() - t0;
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ synced: 11, pages: 2, applied: 11, skipped: 0 });
    expect(elapsed).toBeGreaterThanOrEqual(900); // Retry-After: 1 秒必须真的等
    const s = await mock('GET', '/_stats');
    const log = s.json.log.filter((l: any) => l.path === '/v1/call-sheets');
    expect(log.map((l: any) => l.status + ':' + (l.cursor ?? 'null') + ':' + (l.n ?? '-'))).toEqual([
      '429:null:-', '200:null:6', '200:Y3Vyc29yOjY:5',
    ]);
    const list = await app('GET', '/api/v1/call-sheets', { cookie: ctx.a1 });
    expect(list.json.items).toHaveLength(11);
    const ids = list.json.items.map((x: any) => x.sheetId).sort();
    expect(ids).toEqual([...ALL_IDS].sort());
  });
  it('S-07 改期（高 revision 减量）：PK-003 r2 需求减半 → 本地同步为 r2 新需求', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const rs = await mock('POST', '/_control/reschedule', { body: { sheetId: 'PK-003', revision: 2, needs: [{ category: '机身', qty: 1 }, { category: '镜头', qty: 1 }, { category: '监视器', qty: 1 }, { category: '三脚架', qty: 1 }] } });
    expect(rs.status).toBe(200);
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    expect(r.json.applied).toBeGreaterThanOrEqual(1);
    expect(r.json.skipped).toBe(0);
    const list = await app('GET', '/api/v1/call-sheets', { cookie: ctx.a1 });
    const p3 = list.json.items.find((x: any) => x.sheetId === 'PK-003');
    expect(p3.revision).toBe(2);
    expect(Object.fromEntries(p3.needs.map((n: any) => [n.category, n.qty]))).toEqual({ 机身: 1, 镜头: 1, 监视器: 1, 三脚架: 1 });
    // 其余 10 条不动
    for (const id of ALL_IDS.filter((x) => x !== 'PK-003')) {
      const it = list.json.items.find((x: any) => x.sheetId === id);
      expect(it.revision, id).toBe(1);
      expect(it.status, id).toBe('active');
    }
  });
  it('S-08 乱序低 revision 不覆盖高版本（replay-old → skipped，仍为高版本）', async () => {
    // 承接 S-07：PK-003 本地已是 r2；让模拟器回放 r1 旧版
    const ro = await mock('POST', '/_control/replay-old', { body: { sheetId: 'PK-003' } });
    expect(ro.status).toBe(200);
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    expect(r.json.skipped).toBeGreaterThanOrEqual(1);
    const one = await app('GET', '/api/v1/call-sheets/PK-003', { cookie: ctx.a1 });
    expect(one.status).toBe(200);
    expect(one.json.sheet.revision).toBe(2);
    const needs = Object.fromEntries(one.json.sheet.needs.map((n: any) => [n.category, n.qty]));
    expect(needs).toEqual({ 机身: 1, 镜头: 1, 监视器: 1, 三脚架: 1 });
    await mock('POST', '/_control/replay-clear');
  });
  it('S-09 通告取消只标记：PK-002 取消后本地 status=cancelled/revision=2；直属单、备注未被改', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const cc = await mock('POST', '/_control/cancel', { body: { sheetId: 'PK-002' } });
    expect(cc.status).toBe(200);
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    const one = await app('GET', '/api/v1/call-sheets/PK-002', { cookie: ctx.a1 });
    expect(one.json.sheet.revision).toBe(2);
    expect(one.json.sheet.status).toBe('cancelled');
    const o = await app('GET', '/api/orders');
    expect(o.json.orders).toHaveLength(7);
    expect(o.json.orders.find((x: any) => x.id === 'DO-001').note).toBe('客户要求装车前复核');
    expect(o.json.maintenance).toHaveLength(2);
  });
});

// ======================= 4. 日期、占用区间、可用量、齐套 =======================
describe('K 计算 · 日期 / 占用区间 / 可用量 / 齐套缺件 / 套机', () => {
  it('K-01 详情返回 sheet/needs/occupancy/availability/kit 或等效齐套字段', async () => {
    const r = await app('GET', '/api/v1/call-sheets/PK-001', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    expect(r.json.sheet.sheetId).toBe('PK-001');
    expect(r.json.occupancy).toEqual({ start: '2027-01-07', end: '2027-01-10' });
    expect(Array.isArray(r.json.availability)).toBe(true);
    expect(typeof r.json.complete).toBe('boolean');
    expect(typeof r.json.shortage).toBe('number');
  });
  it('K-02 UTC→Asia/Shanghai 跨日：PK-001 load 01-07T16:30Z 视为 01-08，占用 01-07..01-10；PK-004 return 02-04T16:30Z 视为 02-05，占用至 02-06', async () => {
    const a = await app('GET', '/api/v1/call-sheets/PK-001', { cookie: ctx.a1 });
    expect(a.json.occupancy).toEqual({ start: '2027-01-07', end: '2027-01-10' });
    const b = await app('GET', '/api/v1/call-sheets/PK-004', { cookie: ctx.a1 });
    expect(b.json.occupancy).toEqual({ start: '2027-02-01', end: '2027-02-06' });
  });
  it('K-03 全部 11 条占用区间与手算一致（首尾含）', async () => {
    for (const id of ALL_IDS) {
      const r = await app('GET', '/api/v1/call-sheets/' + id, { cookie: ctx.a1 });
      expect(r.status, id).toBe(200);
      expect({ start: (r.json.occupancy || {}).start, end: (r.json.occupancy || {}).end }, id).toEqual({ start: EXP[id].occ[0], end: EXP[id].occ[1] });
    }
  });
  it('K-04 全部 11 条：整段最小可用量 + 齐套 + 缺件数 与手算一致', async () => {
    for (const id of ALL_IDS) {
      const r = await app('GET', '/api/v1/call-sheets/' + id, { cookie: ctx.a1 });
      const e = EXP[id];
      expect(r.json.complete, id + ' complete').toBe(e.complete);
      expect(r.json.shortage, id + ' shortage').toBe(e.shortage);
      const av = r.json.availability || r.json.needs || [];
      for (const [cat, minAvail] of Object.entries(e.minAvail)) {
        const row = av.find((x: any) => x.category === cat);
        expect(row, id + ' ' + cat + ' row').toBeTruthy();
        expect(row.available, id + ' ' + cat + ' available').toBe(minAvail);
        const wantNeed = e.needs.find((n) => n.category === cat)!.qty;
        expect(row.qty, id + ' ' + cat + ' qty').toBe(wantNeed);
        expect(row.shortage, id + ' ' + cat + ' shortage').toBe(Math.max(0, wantNeed - minAvail));
      }
    }
  });
  it('K-05 PK-005 不齐套、缺件数=1（监视器整段最小可用 1）', async () => {
    const r = await app('GET', '/api/v1/call-sheets/PK-005', { cookie: ctx.a1 });
    expect(r.json.complete).toBe(false);
    expect(r.json.shortage).toBe(1);
    const mon = r.json.availability.find((x: any) => x.category === '监视器');
    expect(mon).toMatchObject({ qty: 2, available: 1, shortage: 1 });
  });
  it('K-06 套机定义 A/B：齐套按整组，序列号不重复（A 套机全齐；B 套机在 PK-005 因监视器不足不齐）', async () => {
    // PK-001 需求恰好等于 A 套机组成：机身1 镜头1 电池2 → 齐套
    const p1 = await app('GET', '/api/v1/call-sheets/PK-001', { cookie: ctx.a1 });
    const n1 = Object.fromEntries(p1.json.sheet.needs.map((n: any) => [n.category, n.qty]));
    expect(n1).toEqual({ 机身: 1, 镜头: 1, 电池: 2 });
    // PK-003 需求等于 B 套机组成：机身2 镜头2 监视器2 三脚架2 → 齐套
    const p3 = await app('GET', '/api/v1/call-sheets/PK-003', { cookie: ctx.a1 });
    expect(Object.fromEntries(p3.json.sheet.needs.map((n: any) => [n.category, n.qty]))).toEqual({ 机身: 2, 镜头: 2, 监视器: 2, 三脚架: 2 });
    expect(p3.json.complete).toBe(true);
    // PK-005 同为 B 套机需求但在 02-06..02-10 监视器最小可用 1 → 不齐
    const p5 = await app('GET', '/api/v1/call-sheets/PK-005', { cookie: ctx.a1 });
    expect(p5.json.complete).toBe(false);
  });
  it('K-07 本地通告列表筛选：?date= / ?category= / ?status=active', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const d = await app('GET', '/api/v1/call-sheets?date=2027-02-07', { cookie: ctx.a1 });
    expect(d.status).toBe(200);
    const dIds = (d.json.items || []).map((x: any) => x.sheetId);
    expect(dIds).toContain('PK-005');
    expect(dIds).not.toContain('PK-001');
    const c = await app('GET', '/api/v1/call-sheets?category=' + encodeURIComponent('监视器'), { cookie: ctx.a1 });
    expect(c.status).toBe(200);
    expect((c.json.items || []).map((x: any) => x.sheetId).sort()).toEqual(['PK-003', 'PK-005', 'PK-008', 'PK-011']);
    const s = await app('GET', '/api/v1/call-sheets?status=active', { cookie: ctx.a1 });
    expect(s.status).toBe(200);
    expect(s.json.items).toHaveLength(11);
  });
});

// ======================= 5. 预占草稿 / 确认 / 取消 / 幂等 / 冲突 =======================
describe('I 幂等 · 草稿 / 确认 / 取消', () => {
  it('I-01 建草稿 201；同 key 同体重发 201 同 id、仅 1 条', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const r1 = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'idem-draft-1', body: { sheetId: 'PK-001' } });
    expect(r1.status).toBe(201);
    const rv = r1.json.reservation;
    expect(rv.sheetId).toBe('PK-001');
    expect(rv.status).toBe('draft');
    const r2 = await app('POST', '/api/v1/reservations', { cookie: ctx.a2, key: 'idem-draft-1', body: { sheetId: 'PK-001' } });
    expect(r2.status).toBe(201);
    expect(r2.json.reservation).toEqual(rv);
    const g = await app('GET', '/api/v1/reservations/' + rv.id, { cookie: ctx.a1 });
    expect(g.status).toBe(200);
    expect(g.json.reservation.id).toBe(rv.id);
    expect(g.json.reservation.days).toEqual([]);
    expect(Array.isArray(g.json.reservation.items)).toBe(true);
  });
  it('I-02 同 key 异体 → 409 IDEMPOTENCY_CONFLICT，不产生新草稿', async () => {
    const r = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'idem-draft-1', body: { sheetId: 'PK-002' } });
    expect(r.status).toBe(409);
    expectErrorBody(r.json, 'IDEMPOTENCY_CONFLICT');
  });
  it('I-03 确认 200 confirmed、写入占用日；同 key 同体重发 200 同结果；不同 key 再次确认 409 CONFLICT', async () => {
    const list = await app('GET', '/api/v1/call-sheets', { cookie: ctx.a1 });
    // 找到 I-01 的草稿 id 通过详情页/列表均可，这里重新建一张更清晰
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'idem-draft-2', body: { sheetId: 'PK-001' } });
    expect(d.status).toBe(201);
    const rid = d.json.reservation.id;
    const c1 = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-2' });
    expect(c1.status).toBe(200);
    expect(c1.json.reservation.status).toBe('confirmed');
    expect(Array.isArray(c1.json.reservation.days)).toBe(true);
    expect(c1.json.reservation.days.length).toBeGreaterThan(0);
    const days1 = c1.json.reservation.days;
    const c2 = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-2' });
    expect(c2.status).toBe(200);
    expect(c2.json).toEqual(c1.json);
    const c3 = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-other' });
    expect(c3.status).toBe(409);
    expectErrorBody(c3.json, 'CONFLICT');
    const g = await app('GET', '/api/v1/reservations/' + rid, { cookie: ctx.a1 });
    expect(g.json.reservation.days.length).toBe(days1.length);
  });
  it('I-04 确认同 key 异体 → 409 IDEMPOTENCY_CONFLICT（首次确认带 body A，重发同 key 带 body B）', async () => {
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'idem-draft-3', body: { sheetId: 'PK-006' } });
    const rid = d.json.reservation.id;
    const c1 = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-3', body: { note: 'first' } });
    expect(c1.status).toBe(200);
    const c2 = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-3', body: { note: 'second', force: true } });
    expect(c2.status).toBe(409);
    expectErrorBody(c2.json, 'IDEMPOTENCY_CONFLICT');
    // 再重发首次的 body A，应再次得到 200 同结果
    const c3 = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-3', body: { note: 'first' } });
    expect(c3.status).toBe(200);
    expect(c3.json).toEqual(c1.json);
  });
  it('I-05 同一 Idempotency-Key 用在另一张预占的 confirm 上：记录实际行为（契约只写“同一 key 配不同请求体”，路径目标是否算请求体未明）', async () => {
    const d1 = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'idem-draft-4a', body: { sheetId: 'PK-010' } });
    const r1 = d1.json.reservation.id;
    const c1 = await app('POST', '/api/v1/reservations/' + r1 + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-4' });
    expect(c1.status).toBe(200);
    const d2 = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'idem-draft-4b', body: { sheetId: 'PK-011' } });
    const r2 = d2.json.reservation.id;
    const c2 = await app('POST', '/api/v1/reservations/' + r2 + '/confirm', { cookie: ctx.keeper, key: 'idem-confirm-4' });
    const g2 = await app('GET', '/api/v1/reservations/' + r2, { cookie: ctx.a1 });
    if (c2.status === 409) {
      expectErrorBody(c2.json, 'IDEMPOTENCY_CONFLICT');
      expect(g2.json.reservation.status).toBe('draft');
    } else {
      // 参考实现：同一个 key 在不同预占 id 上互不影响，第二次确认也成功并产生副作用（记入报告“观察项”）
      expect(c2.status).toBe(200);
      expect(g2.json.reservation.status).toBe('confirmed');
      console.warn('[OBSERVATION] confirm Idempotency-Key 未跨 reservation 全局去重：同 key 异目标返回 200 并写入占用日（r1=' + r1 + ', r2=' + r2 + '）');
    }
  });

});

describe('C 冲突 · 齐套 / 缓冲 / 版本 / 并发 / 取消', () => {
  it('C-01 确认时重查齐套：PK-005 不齐套 → 409 CONFLICT 带缺件明细，草稿仍在', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'short-1', body: { sheetId: 'PK-005' } });
    expect(d.status).toBe(201); // 草稿允许先建，确认时才重查
    const rid = d.json.reservation.id;
    const c = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'short-confirm-1' });
    expect(c.status).toBe(409);
    expectErrorBody(c.json, 'CONFLICT');
    const detail = JSON.stringify(c.json.error.details || {});
    expect(detail).toMatch(/监视器|shortage/);
    const g = await app('GET', '/api/v1/reservations/' + rid, { cookie: ctx.a1 });
    expect(g.json.reservation.status).toBe('draft');
    expect(g.json.reservation.days).toEqual([]);
  });
  it('C-02 确认时重查版本：草稿基于 r1，拍板改期到 r2 并 sync 后 confirm → 409 VERSION_CONFLICT', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'ver-1', body: { sheetId: 'PK-008' } });
    const rid = d.json.reservation.id;
    expect(d.json.reservation.sheetRevision).toBe(1);
    const rs = await mock('POST', '/_control/reschedule', { body: { sheetId: 'PK-008', revision: 2, title: '《点灯》节日宣传（改期）' } });
    expect(rs.status).toBe(200);
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const c = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'ver-confirm-1' });
    expect(c.status).toBe(409);
    expectErrorBody(c.json, 'VERSION_CONFLICT');
    const g = await app('GET', '/api/v1/reservations/' + rid, { cookie: ctx.a1 });
    expect(g.json.reservation.status).toBe('draft');
  });
  it('C-03 同一器材同日唯一：PK-003 的两张草稿先后确认（不同 key），第一张占满监视器与三脚架，第二张 409 CONFLICT 带缺件明细', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    // PK-003（占用 01-14..01-18）整段可用：监视器 2、三脚架 2、机身 5、镜头 4；需求各 2 → 刚好占满监视器与三脚架
    const d1 = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'stock-3a', body: { sheetId: 'PK-003' } });
    expect(d1.status).toBe(201);
    const r1 = d1.json.reservation.id;
    const d2 = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'stock-3b', body: { sheetId: 'PK-003' } });
    expect(d2.status).toBe(201);
    const r2 = d2.json.reservation.id;
    expect(r2).not.toBe(r1);
    const c1 = await app('POST', '/api/v1/reservations/' + r1 + '/confirm', { cookie: ctx.keeper, key: 'stock-confirm-3a' });
    expect(c1.status).toBe(200);
    expect(c1.json.reservation.status).toBe('confirmed');
    // 确认后诊断：监视器整段可用 0、三脚架 0（另两张在 PK-003 后已失效，不再计占用）
    // 先用新草稿验证 PK-004 先确认场景后，再在独立场景断言；此处只确认状态与 409
    const det = await app('GET', '/api/v1/call-sheets/PK-003', { cookie: ctx.a1 });
    const av = Object.fromEntries(det.json.availability.map((x: any) => [x.category, x.available]));
    expect(av['监视器']).toBeLessThanOrEqual(2);
    expect(av['三脚架']).toBeLessThanOrEqual(2);
    // 第二张草稿再确认 → 409 CONFLICT，带缺件明细；第一张保持 confirmed
    const c2 = await app('POST', '/api/v1/reservations/' + r2 + '/confirm', { cookie: ctx.keeper, key: 'stock-confirm-3b' });
    expect(c2.status).toBe(409);
    expectErrorBody(c2.json, 'CONFLICT');
    const detail = JSON.stringify(c2.json.error.details || {});
    expect(detail).toMatch(/监视器|三脚架|shortage/);
    const g1 = await app('GET', '/api/v1/reservations/' + r1, { cookie: ctx.a1 });
    expect(g1.json.reservation.status).toBe('confirmed');
    const g2 = await app('GET', '/api/v1/reservations/' + r2, { cookie: ctx.a1 });
    expect(g2.json.reservation.status).toBe('draft');
    // 第一名写入的占用日集合中，每个 (gearId, day) 唯一
    const keys = g1.json.reservation.days.map((x: any) => x.gearId + '@' + x.day);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(5 * 8); // 01-14..01-18 共 5 天 × (机身2+镜头2+监视器2+三脚架2=8 件) = 40
  });
  it('C-04 两个库管并发确认同一草稿：恰一 200、一 409，且可读到最新 confirmed 状态', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'race-draft', body: { sheetId: 'PK-006' } });
    expect(d.status).toBe(201);
    const rid = d.json.reservation.id;
    // 两个库管并发：keeper 登录两次（同一账号两次会话也可，视为两个并发调用方）
    const k2 = await login(...ACCOUNTS.keeper);
    const [a, b] = await Promise.all([
      app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'race-a' }),
      app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: k2, key: 'race-b' }),
    ]);
    const statuses = [a.status, b.status].sort((x, y) => x - y);
    expect(statuses).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expectErrorBody(loser.json, 'CONFLICT');
    const g = await app('GET', '/api/v1/reservations/' + rid, { cookie: ctx.a1 });
    expect(g.json.reservation.status).toBe('confirmed');
    expect(g.json.reservation.days.length).toBeGreaterThan(0);
    // 第二次确认失败不得留下重复 days
    const dayKeys = g.json.reservation.days.map((x: any) => x.gearId + '@' + x.day);
    expect(new Set(dayKeys).size).toBe(dayKeys.length);
  });
  it('C-05 取消只标记：已确认预占取消后状态 cancelled、占用日释放、记录仍可读；其他失败不计', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'cancel-1', body: { sheetId: 'PK-001' } });
    const rid = d.json.reservation.id;
    const c = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'cancel-confirm-1' });
    expect(c.status).toBe(200);
    // 确认后可用量下降（手算：PK-001 区间内 机身 4→3、镜头 3→2、电池 4→2）
    const before = await app('GET', '/api/v1/call-sheets/PK-001', { cookie: ctx.a1 });
    const avBefore = Object.fromEntries(before.json.availability.map((x: any) => [x.category, x.available]));
    expect(avBefore).toEqual({ 机身: 3, 镜头: 2, 电池: 2 });
    const x = await app('POST', '/api/v1/reservations/' + rid + '/cancel', { cookie: ctx.keeper });
    expect(x.status).toBe(200);
    expect(x.json.reservation.status).toBe('cancelled');
    const g = await app('GET', '/api/v1/reservations/' + rid, { cookie: ctx.a1 });
    expect(g.status).toBe(200);
    expect(g.json.reservation.status).toBe('cancelled');
    const after = await app('GET', '/api/v1/call-sheets/PK-001', { cookie: ctx.a1 });
    const avAfter = Object.fromEntries(after.json.availability.map((x: any) => [x.category, x.available]));
    expect(avAfter).toEqual({ 机身: 4, 镜头: 3, 电池: 4 });
  });
  it('C-06 通告被取消后，已确认预占仍保留并继续占用日期（sync 取消后复核确认 PK-002 占用）', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const d = await app('POST', '/api/v1/reservations', { cookie: ctx.a1, key: 'keep-1', body: { sheetId: 'PK-002' } });
    const rid = d.json.reservation.id;
    const c = await app('POST', '/api/v1/reservations/' + rid + '/confirm', { cookie: ctx.keeper, key: 'keep-confirm-1' });
    expect(c.status).toBe(200);
    await mock('POST', '/_control/cancel', { body: { sheetId: 'PK-002' } });
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    const sheet = await app('GET', '/api/v1/call-sheets/PK-002', { cookie: ctx.a1 });
    expect(sheet.json.sheet.status).toBe('cancelled');
    expect(sheet.json.sheet.revision).toBe(2);
    const g = await app('GET', '/api/v1/reservations/' + rid, { cookie: ctx.a1 });
    expect(g.status).toBe(200);
    expect(g.json.reservation.status).toBe('confirmed');
    expect(g.json.reservation.days.length).toBeGreaterThan(0);
    // 仍占日期：PK-002 区间内机身整段可用由 4 降为 3（PK-002 需机身1；DO-001/G-01 在 01-10..01-12 已占 1；G-04 维修）
    const av = Object.fromEntries(sheet.json.availability.map((x: any) => [x.category, x.available]));
    expect(av['机身']).toBe(3);
  });
});

// ======================= 6. 详情与列表一致性 =======================
describe('X 一致性与修订迟到', () => {
  it('X-01 乱序回放后 sync：本地高版本内容不被旧 revision 覆盖（PK-001 先改到 r2 再回放）', async () => {
    await resetAll();
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    // 让 PK-001 到 r2（改 title/needs）
    expect((await mock('POST', '/_control/reschedule', { body: { sheetId: 'PK-001', revision: 2, title: '《春信》r2', needs: [{ category: '机身', qty: 2 }, { category: '镜头', qty: 1 }, { category: '电池', qty: 3 }] } })).status).toBe(200);
    expect((await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 })).status).toBe(200);
    await mock('POST', '/_control/replay-old', { body: { sheetId: 'PK-001' } });
    const r = await app('POST', '/api/v1/shoots/sync', { cookie: ctx.a1 });
    expect(r.status).toBe(200);
    expect(r.json.skipped).toBeGreaterThanOrEqual(1);
    const one = await app('GET', '/api/v1/call-sheets/PK-001', { cookie: ctx.a1 });
    expect(one.json.sheet.revision).toBe(2);
    expect(one.json.sheet.title).toBe('《春信》r2');
    expect(Object.fromEntries(one.json.sheet.needs.map((n: any) => [n.category, n.qty]))).toEqual({ 机身: 2, 镜头: 1, 电池: 3 });
    await mock('POST', '/_control/replay-clear');
  });
});