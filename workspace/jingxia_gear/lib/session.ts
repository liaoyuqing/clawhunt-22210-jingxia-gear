import { cookies } from 'next/headers';
import { findUserByToken } from './repo';
import type { PublicUser } from './types';

export const SESSION_COOKIE = 'jx_session';

export async function getSessionUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findUserByToken(token);
}

export function sessionFromRequestCookie(cookieValue: string | undefined): PublicUser | null {
  if (!cookieValue) return null;
  return findUserByToken(cookieValue);
}
