import { NextRequest, NextResponse } from 'next/server';
import { requireRoles } from '@/lib/auth';
import { getReservation } from '@/lib/reservations';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = requireRoles(req, ['assistant', 'keeper', 'viewer']);
  if ('denied' in gate) return gate.denied;
  const { id } = await ctx.params;
  const reservation = getReservation(id);
  if (!reservation) return NextResponse.json({ error: { code: 'NOT_FOUND', message: '预占不存在' } }, { status: 404 });
  return NextResponse.json({ reservation });
}
