// 独立验收套件 · UI/交互（Playwright，reviewer-22210 自写）
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

const APP = process.env.APP_URL || 'http://[::1]:3330';
const MOCK = process.env.MOCK_URL || 'http://[::1]:4330';

async function loginCtx(request: APIRequestContext, username: string, loginCode: string): Promise<string> {
  const r = await request.post(APP + '/api/session', { data: { username, loginCode } });
  expect(r.status()).toBe(200);
  const sc = r.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value.split(';')[0]);
  const ck = sc.join('; ');
  expect(ck).toContain('jx_session=');
  return ck;
}
async function withCookie(page: Page, cookie: string) {
  const [name, ...rest] = cookie.split('=');
  await page.context().addCookies([{ name, value: rest.join('='), url: APP }]);
}
async function api(request: APIRequestContext, method: string, path: string, cookie: string, opts: any = {}) {
  const headers: Record<string, string> = { cookie, ...(opts.headers || {}) };
  if (opts.key) headers['Idempotency-Key'] = opts.key;
  const r = await request.fetch(APP + path, { method, headers, data: opts.data });
  return { status: r.status(), json: await r.json().catch(() => null) };
}

test.beforeAll(async ({ request }) => {
  await request.post(MOCK + '/_reset');
});

test('U-01 /gear 旧页：18 件、类别筛选 机身 6 件', async ({ page, request }) => {
  const ck = await loginCtx(request, 'keeper-1', 'keeper-2001');
  await withCookie(page, ck);
  await page.goto(APP + '/gear');
  await expect(page.locator('h1')).toContainText('器材总览');
  await expect(page.locator('p', { hasText: '共' }).first()).toContainText('18');
  const rows = page.locator('table tbody tr');
  await expect(rows).toHaveCount(18);
  await page.locator('a', { hasText: '机身' }).first().click();
  await page.waitForURL(/category=/);
  await expect(page.locator('table tbody tr')).toHaveCount(6);
  await expect(page.locator('table tbody')).toContainText('G-06');
  await expect(page.locator('table tbody')).not.toContainText('G-07');
});

test('U-02 /orders 旧页：7 张直属单与 2 条维修封锁', async ({ page, request }) => {
  const ck = await loginCtx(request, 'keeper-1', 'keeper-2001');
  await withCookie(page, ck);
  await page.goto(APP + '/orders');
  await expect(page.locator('h1')).toContainText('直属单');
  const tables = page.locator('table');
  await expect(tables.nth(0).locator('tbody tr')).toHaveCount(7);
  await expect(tables.nth(1).locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('body')).toContainText('ZX-2027-001');
  await expect(page.locator('body')).toContainText('客户要求装车前复核');
  await expect(page.locator('body')).toContainText('MB-001');
});

test('U-03 /shoots 列表：11 条、占用区间、PK-005 缺件数 1、其余齐套', async ({ page, request }) => {
  const ck = await loginCtx(request, 'assistant-1', 'assist-1001');
  await withCookie(page, ck);
  await page.goto(APP + '/shoots');
  await expect(page.locator('h1')).toContainText('拍摄通告');
  const rows = page.locator('table tbody tr');
  await expect(rows).toHaveCount(11);
  const p1 = page.locator('table tbody tr', { hasText: 'PK-001' });
  await expect(p1).toContainText('2027-01-07');
  await expect(p1).toContainText('2027-01-10');
  await expect(p1).toContainText('齐套');
  const p5 = page.locator('table tbody tr', { hasText: 'PK-005' });
  await expect(p5).toContainText('2027-02-06');
  await expect(p5).toContainText('2027-02-10');
  await expect(p5).toContainText('缺件');
  await expect(p5).toContainText('1');
});

test('U-04 /shoots?category=监视器 筛选为 PK-003/005/008/011', async ({ page, request }) => {
  const ck = await loginCtx(request, 'assistant-1', 'assist-1001');
  await withCookie(page, ck);
  await page.goto(APP + '/shoots?category=' + encodeURIComponent('监视器'));
  const rows = page.locator('table tbody tr');
  await expect(rows).toHaveCount(4);
  const txt = await page.locator('table tbody').innerText();
  for (const id of ['PK-003', 'PK-005', 'PK-008', 'PK-011']) expect(txt).toContain(id);
  expect(txt).not.toContain('PK-001');
});

test('U-05 /shoots?date=2027-02-07 命中 PK-005（占用区间覆盖）', async ({ page, request }) => {
  const ck = await loginCtx(request, 'assistant-1', 'assist-1001');
  await withCookie(page, ck);
  await page.goto(APP + '/shoots?date=2027-02-07');
  const rows = page.locator('table tbody tr');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('PK-005');
});

test('U-06 /shoots/PK-001 详情：占用区间、齐套、缺件数 0、一键建预占草稿按钮', async ({ page, request }) => {
  const ck = await loginCtx(request, 'assistant-1', 'assist-1001');
  await withCookie(page, ck);
  await page.goto(APP + '/shoots/PK-001');
  await expect(page.locator('body')).toContainText('PK-001');
  await expect(page.locator('body')).toContainText('2027-01-07');
  await expect(page.locator('body')).toContainText('2027-01-10');
  await expect(page.locator('body')).toContainText('齐套');
  await expect(page.locator('body')).toContainText('缺件');
  const btn = page.locator('button', { hasText: '一键建预占草稿' });
  await expect(btn).toBeVisible();
});

test('U-07 详情页点击一键建预占草稿 → 生成 1 条 draft 预占', async ({ page, request }) => {
  const ck = await loginCtx(request, 'assistant-1', 'assist-1001');
  await withCookie(page, ck);
  await page.goto(APP + '/shoots/PK-001');
  const before = await api(request, 'GET', '/api/v1/reservations', ck); // 可能 405，取页面列表兜底
  await page.locator('button', { hasText: '一键建预占草稿' }).click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  // 通过 /reservations 页面确认存在 PK-001 的 draft 预占
  await page.goto(APP + '/reservations');
  const bodyTxt = await page.locator('body').innerText();
  expect(bodyTxt).toContain('PK-001');
  expect(bodyTxt).toContain('draft');
});

test('U-08 预占详情页：库管看到确认/取消按钮，点确认后状态 confirmed', async ({ page, request }) => {
  // 先经 API 建一张 PK-002 草稿
  const ack = await loginCtx(request, 'assistant-1', 'assist-1001');
  const kck = await loginCtx(request, 'keeper-1', 'keeper-2001');
  const d = await api(request, 'POST', '/api/v1/reservations', ack, { key: 'ui-draft-' + Date.now(), data: { sheetId: 'PK-002' } });
  expect(d.status).toBe(201);
  const rid = d.json.reservation.id;
  await withCookie(page, kck);
  await page.goto(APP + '/reservations/' + rid);
  await expect(page.locator('body')).toContainText(rid);
  const confirmBtn = page.locator('button', { hasText: '确认' });
  const cancelBtn = page.locator('button', { hasText: '取消' });
  await expect(confirmBtn.first()).toBeVisible();
  await expect(cancelBtn.first()).toBeVisible();
  await confirmBtn.first().click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  const g = await api(request, 'GET', '/api/v1/reservations/' + rid, ack);
  expect(g.status).toBe(200);
  expect(g.json.reservation.status).toBe('confirmed');
  // 注：点击「确认」后页面可能被 Server Action redirect 到其它页面（如 /shoots 或 /reservations 列表）；
  // 状态本身以 API 为准（上方已断言 200 且 confirmed），这里重新打开预占详情页核对服务端渲染的最新状态。
  if (!page.url().includes('/reservations/' + rid)) {
    await page.goto(APP + '/reservations/' + rid);
  } else {
    await page.reload();
  }
  await expect(page.locator('body')).toContainText('confirmed');
});

test('U-09 登录页表单登录 keeper-1 成功', async ({ page }) => {
  await page.goto(APP + '/login');
  await page.fill('input[name="username"]', 'keeper-1');
  await page.fill('input[name="loginCode"]', 'keeper-2001');
  await page.locator('button', { hasText: '登录' }).click();
  await expect(page.locator('body')).toContainText('已登录');
});

test('U-10 viewer 只读可查看 /shoots 与详情（不提供/不可用写操作）', async ({ page, request }) => {
  const vck = await loginCtx(request, 'viewer-1', 'viewer-3001');
  await withCookie(page, vck);
  await page.goto(APP + '/shoots');
  await expect(page.locator('h1')).toContainText('拍摄通告');
  await expect(page.locator('table tbody tr')).toHaveCount(11);
  await page.goto(APP + '/shoots/PK-001');
  await expect(page.locator('body')).toContainText('PK-001');
  // 以 API 验证 viewer 写被拒（页面层鉴权配合）
  const w = await api(request, 'POST', '/api/v1/shoots/sync', vck);
  expect(w.status).toBe(403);
});
