import { NextRequest, NextResponse } from 'next/server';
import { requireRoles, errorResponse } from '@/lib/auth';
import { syncCallSheets } from '@/lib/call-sheets';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const gate = requireRoles(req, ['assistant']);
  if ('denied' in gate) return gate.denied;
  try {
    const result = await syncCallSheets();
    return NextResponse.json(result);
  } catch (e) {
    return errorResponse(502, 'UPSTREAM_ERROR', String((e as Error).message));
  }
}
