// 独立验收套件 · 公共工具（reviewer-22210 自写）
export const APP = process.env.APP_URL || 'http://[::1]:3330';
export const MOCK = process.env.MOCK_URL || 'http://[::1]:4330';

export interface Res { status: number; headers: Headers; text: string; json: any; }

export async function req(method: string, url: string, opts: { cookie?: string; key?: string; body?: unknown; form?: string; rawBody?: string; headers?: Record<string, string> } = {}): Promise<Res> {
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.key) headers['Idempotency-Key'] = opts.key;
  let body: string | undefined;
  if (opts.form !== undefined) { headers['content-type'] = 'application/x-www-form-urlencoded'; body = opts.form; }
  else if (opts.rawBody !== undefined) { body = opts.rawBody; if (!headers['content-type']) headers['content-type'] = 'application/json'; }
  else if (opts.body !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(opts.body); }
  let r: Response | null = null; let lastErr: any = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    try { r = await fetch(url, { method, headers: { ...headers, connection: 'close' }, body, redirect: 'manual' }); lastErr = null; break; }
    catch (e) { lastErr = e; await sleep(400 + attempt * 300); }
  }
  if (!r) throw lastErr;
  const text = await r.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: r.status, headers: r.headers, text, json };
}
export const app = (method: string, path: string, opts: any = {}) => req(method, APP + path, opts);
export const mock = (method: string, path: string, opts: any = {}) => req(method, MOCK + path, opts);

export async function login(username: string, loginCode: string): Promise<string> {
  let r = await app('POST', '/api/session', { body: { username, loginCode } });
  for (let i = 0; i < 5 && r.status !== 200; i++) { await sleep(700); r = await app('POST', '/api/session', { body: { username, loginCode } }); }
  if (r.status !== 200) throw new Error('login failed for ' + username + ': ' + r.status);
  // Node fetch: getSetCookie()
  const sc = (r.headers as any).getSetCookie ? (r.headers as any).getSetCookie() : [r.headers.get('set-cookie') || ''];
  const cookie = sc.map((x: string) => x.split(';')[0]).filter(Boolean).join('; ');
  if (!cookie.includes('jx_session=')) throw new Error('no jx_session cookie for ' + username);
  return cookie;
}

export const ACCOUNTS = {
  a1: ['assistant-1', 'assist-1001'],
  a2: ['assistant-2', 'assist-1002'],
  keeper: ['keeper-1', 'keeper-2001'],
  viewer: ['viewer-1', 'viewer-3001'],
} as const;

export function expectErrorBody(json: any, code: string) {
  if (!json || typeof json !== 'object' || !json.error) throw new Error('missing error envelope: ' + JSON.stringify(json));
  if (json.error.code !== code) throw new Error('expected code ' + code + ' got ' + json.error.code);
  if (typeof json.error.message !== 'string' || !json.error.message) throw new Error('missing error.message');
}

export function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }