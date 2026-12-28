import { NextRequest, NextResponse } from 'next/server';
import { requireRoles, errorResponse } from '@/lib/auth';
import { HttpError, cancelReservation } from '@/lib/reservations';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = requireRoles(req, ['keeper']);
  if ('denied' in gate) return gate.denied;
  const { id } = await ctx.params;
  try {
    const reservation = cancelReservation(id);
    return NextResponse.json({ reservation });
  } catch (e) {
    if (e instanceof HttpError) return errorResponse(e.status, e.code, e.message, e.details);
    throw e;
  }
}
