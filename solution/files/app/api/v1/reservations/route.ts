import { NextRequest, NextResponse } from 'next/server';
import { requireRoles, errorResponse } from '@/lib/auth';
import { HttpError, createDraftReservation, findIdempotency, requestHashOf, saveIdempotency } from '@/lib/reservations';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const gate = requireRoles(req, ['assistant']);
  if ('denied' in gate) return gate.denied;
  const key = req.headers.get('idempotency-key');
  if (!key) return errorResponse(400, 'VALIDATION_ERROR', '缺少 Idempotency-Key');
  const body = (await req.json().catch(() => null)) as { sheetId?: string } | null;
  if (!body || !body.sheetId) return errorResponse(400, 'VALIDATION_ERROR', '缺少 sheetId');
  const endpoint = 'POST /api/v1/reservations';
  const hash = requestHashOf(body);
  const prior = findIdempotency(key);
  if (prior) {
    if (prior.endpoint !== endpoint || prior.requestHash !== hash) return errorResponse(409, 'IDEMPOTENCY_CONFLICT', '同一 Idempotency-Key 用于了不同的请求');
    return new NextResponse(prior.responseText, { status: prior.statusCode, headers: { 'content-type': 'application/json' } });
  }
  try {
    const reservation = createDraftReservation(body.sheetId, gate.user.username);
    const payload = JSON.stringify({ reservation });
    saveIdempotency(key, endpoint, hash, 201, payload);
    return new NextResponse(payload, { status: 201, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    if (e instanceof HttpError) return errorResponse(e.status, e.code, e.message, e.details);
    throw e;
  }
}