import { expect } from 'vitest';

export const APP = process.env.VERIFY_BASE_URL || '';
export const PARTNER = process.env.MOCK_PARTNER_URL || '';

export class Session {
  cookie = '';
  async login(username: string, loginCode: string) {
    const res = await fetch(APP + '/api/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, loginCode }),
    });
    expect(res.status).toBe(200);
    const sc = res.headers.get('set-cookie') || '';
    this.cookie = sc.split(';')[0];
    return this;
  }
  async fetch(pathname: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers || {});
    if (this.cookie) headers.set('cookie', this.cookie);
    return fetch(APP + pathname, { ...init, headers, redirect: 'manual' });
  }
  async json(pathname: string, init: RequestInit = {}) {
    const res = await this.fetch(pathname, init);
    let body: any = null;
    try { body = await res.json(); } catch {}
    return { status: res.status, body };
  }
}

export async function partner(pathname: string, body?: unknown) {
  const res = await fetch(PARTNER + pathname, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, body: json };
}

export async function syncAs(session: Session) {
  const r = await session.json('/api/v1/shoots/sync', { method: 'POST' });
  return r;
}
