'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { findUserByToken } from './repo';
import { SESSION_COOKIE } from './session';
import { createDraftReservation, confirmReservation, cancelReservation } from './reservations';

async function currentUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  return token ? findUserByToken(token) : null;
}

export async function createDraftAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) throw new Error('AUTH_REQUIRED');
  if (user.role !== 'assistant') throw new Error('FORBIDDEN');
  const sheetId = String(formData.get('sheetId') || '');
  const r = createDraftReservation(sheetId, user.username);
  redirect('/shoots/' + encodeURIComponent(sheetId) + '?reservation=' + encodeURIComponent(r.id));
}

export async function confirmAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) throw new Error('AUTH_REQUIRED');
  if (user.role !== 'keeper') throw new Error('FORBIDDEN');
  const id = String(formData.get('reservationId') || '');
  try { confirmReservation(id); } catch (e) { redirect('/shoots?confirmError=' + encodeURIComponent((e as Error).message)); }
  redirect('/shoots?confirmed=' + encodeURIComponent(id));
}

export async function cancelAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) throw new Error('AUTH_REQUIRED');
  if (user.role !== 'keeper') throw new Error('FORBIDDEN');
  const id = String(formData.get('reservationId') || '');
  cancelReservation(id);
  redirect('/shoots?cancelled=' + encodeURIComponent(id));
}
