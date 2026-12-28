import { NextRequest, NextResponse } from 'next/server';
import { listGear } from '@/lib/repo';

export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const gear = listGear({ category: sp.get('category'), q: sp.get('q') });
  return NextResponse.json({ items: gear, total: gear.length });
}
