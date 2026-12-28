import { NextRequest, NextResponse } from 'next/server';
import { requireRoles } from '@/lib/auth';
import { getCallSheet, sheetOccupancy } from '@/lib/call-sheets';
import { availabilityForNeeds } from '@/lib/availability';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, ctx: { params: Promise<{ sheetId: string }> }) {
  const gate = requireRoles(req, ['assistant', 'keeper', 'viewer']);
  if ('denied' in gate) return gate.denied;
  const { sheetId } = await ctx.params;
  const sheet = getCallSheet(sheetId);
  if (!sheet) return NextResponse.json({ error: { code: 'NOT_FOUND', message: '通告不存在' } }, { status: 404 });
  const occ = sheetOccupancy(sheet);
  const av = availabilityForNeeds(sheet.needs, occ.start, occ.end);
  return NextResponse.json({ sheet, occupancy: occ, availability: av.detail, complete: av.complete, shortage: av.shortage });
}
