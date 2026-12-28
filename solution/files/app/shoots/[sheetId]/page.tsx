import { notFound } from 'next/navigation';
import { getCallSheet, sheetOccupancy } from '@/lib/call-sheets';
import { availabilityForNeeds } from '@/lib/availability';
import { createDraftAction } from '@/lib/actions';

export const dynamic = 'force-dynamic';

export default async function ShootDetailPage({ params, searchParams }: { params: Promise<{ sheetId: string }>; searchParams: Promise<{ reservation?: string }> }) {
  const { sheetId } = await params;
  const sp = await searchParams;
  const sheet = getCallSheet(sheetId);
  if (!sheet) notFound();
  const occ = sheetOccupancy(sheet);
  const av = availabilityForNeeds(sheet.needs, occ.start, occ.end);
  return (
    <div>
      <h1>{sheet.sheetId} · {sheet.title}</h1>
      <p>状态：{sheet.status}；revision：{sheet.revision}；拍摄日：{sheet.shootOn}</p>
      <p>占用区间：{occ.start} → {occ.end}</p>
      <table>
        <thead><tr><th>类别</th><th>需求</th><th>可用</th><th>缺件</th></tr></thead>
        <tbody>
          {av.detail.map((d) => (
            <tr key={d.category}><td>{d.category}</td><td>{d.qty}</td><td>{d.available}</td><td>{d.shortage}</td></tr>
          ))}
        </tbody>
      </table>
      <p className={av.complete ? 'good' : 'bad'}>{av.complete ? '齐套' : '缺件数 ' + av.shortage}</p>
      <form action={createDraftAction} className="inline">
        <input type="hidden" name="sheetId" value={sheet.sheetId} />
        <button type="submit">一键建预占草稿</button>
      </form>
      {sp.reservation ? <p>已建草稿：{sp.reservation}</p> : null}
    </div>
  );
}
