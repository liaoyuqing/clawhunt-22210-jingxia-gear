import { NextRequest, NextResponse } from 'next/server';
import { requireRoles } from '@/lib/auth';
import { listCallSheets, sheetOccupancy } from '@/lib/call-sheets';
import { availabilityForNeeds } from '@/lib/availability';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const gate = requireRoles(req, ['assistant', 'keeper', 'viewer']);
  if ('denied' in gate) return gate.denied;
  const sp = req.nextUrl.searchParams;
  const sheets = listCallSheets({ date: sp.get('date'), category: sp.get('category'), status: sp.get('status') });
  const items = sheets.map((s) => {
    const occ = sheetOccupancy(s);
    const av = availabilityForNeeds(s.needs, occ.start, occ.end);
    return { ...s, occupancy: occ, complete: av.complete, shortage: av.shortage };
  });
  return NextResponse.json({ items, total: items.length });
}
