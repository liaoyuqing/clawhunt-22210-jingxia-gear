import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createSession, deleteSession, findUserByToken, findUserByUsername } from '@/lib/repo';
import { SESSION_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user = token ? findUserByToken(token) : null;
  if (!user) return NextResponse.json({ error: { code: 'AUTH_REQUIRED', message: '未登录' } }, { status: 401 });
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { username?: string; loginCode?: string } | null;
  if (!body || !body.username || !body.loginCode) return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '需要 username 与 loginCode' } }, { status: 400 });
  const user = findUserByUsername(body.username);
  if (!user || user.loginCode !== body.loginCode) return NextResponse.json({ error: { code: 'AUTH_REQUIRED', message: '账号或登录码不对' } }, { status: 401 });
  const token = randomUUID();
  createSession(token, user.username);
  const res = NextResponse.json({ user: { username: user.username, name: user.name, role: user.role } });
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/' });
  return res;
}

export async function DELETE(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { maxAge: 0, path: '/' });
  return res;
}
