import { NextResponse } from 'next/server';
import { listDirectOrders, listMaintenance } from '@/lib/repo';

export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json({ orders: listDirectOrders(), maintenance: listMaintenance() });
}
