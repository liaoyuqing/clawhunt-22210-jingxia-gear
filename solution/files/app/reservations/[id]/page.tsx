import { notFound } from 'next/navigation';
import { getReservation } from '@/lib/reservations';
import { confirmAction, cancelAction } from '@/lib/actions';

export const dynamic = 'force-dynamic';

export default async function ReservationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getReservation(id);
  if (!r) notFound();
  return (
    <div>
      <h1>预占 {r.id}</h1>
      <p>状态：{r.status}；通告：{r.sheetId}；revision：{r.sheetRevision}</p>
      <ul>{r.items.map((i) => <li key={i.category}>{i.category} × {i.qty}</li>)}</ul>
      <form action={confirmAction} className="inline"><input type="hidden" name="reservationId" value={r.id} /><button type="submit">确认</button></form>
      <form action={cancelAction} className="inline"><input type="hidden" name="reservationId" value={r.id} /><button type="submit">取消</button></form>
    </div>
  );
}
