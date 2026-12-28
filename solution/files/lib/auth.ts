import { NextRequest, NextResponse } from 'next/server';
import { findUserByToken } from './repo';
import { SESSION_COOKIE } from './session';
import type { PublicUser, Role } from './types';

export function requestUser(req: NextRequest): PublicUser | null {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findUserByToken(token);
}

export function errorResponse(status: number, code: string, message: string, details?: unknown): NextResponse {
  return NextResponse.json({ error: { code, message, ...(details === undefined ? {} : { details }) } }, { status });
}

export function requireRoles(req: NextRequest, roles: Role[]): { user: PublicUser } | { denied: NextResponse } {
  const user = requestUser(req);
  if (!user) return { denied: errorResponse(401, 'AUTH_REQUIRED', '未登录') };
  if (!roles.includes(user.role)) return { denied: errorResponse(403, 'FORBIDDEN', '当前角色无权执行该操作') };
  return { user };
}
