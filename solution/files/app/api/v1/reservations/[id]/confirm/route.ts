import { NextRequest, NextResponse } from 'next/server';
import { requireRoles, errorResponse } from '@/lib/auth';
import { HttpError, confirmReservation, findIdempotency, requestHashOf, saveIdempotency } from '@/lib/reservations';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = requireRoles(req, ['keeper']);
  if ('denied' in gate) return gate.denied;
  const { id } = await ctx.params;
  const key = req.headers.get('idempotency-key');
  if (!key) return errorResponse(400, 'VALIDATION_ERROR', '缺少 Idempotency-Key');
  const endpoint = 'POST /api/v1/reservations/' + id + '/confirm';
  const hash = requestHashOf({ id });
  const prior = findIdempotency(key, endpoint);
  if (prior) {
    if (prior.requestHash !== hash) return errorResponse(409, 'IDEMPOTENCY_CONFLICT', '同一 Idempotency-Key 的请求体不一致');
    return new NextResponse(prior.responseText, { status: prior.statusCode, headers: { 'content-type': 'application/json' } });
  }
  try {
    const reservation = confirmReservation(id);
    const payload = JSON.stringify({ reservation });
    saveIdempotency(key, endpoint, hash, 200, payload);
    return new NextResponse(payload, { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    if (e instanceof HttpError) return errorResponse(e.status, e.code, e.message, e.details);
    throw e;
  }
}
