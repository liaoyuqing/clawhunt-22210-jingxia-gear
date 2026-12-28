import Link from 'next/link';
import { listCallSheets, sheetOccupancy } from '@/lib/call-sheets';
import { availabilityForNeeds } from '@/lib/availability';
import { listCategories } from '@/lib/repo';

export const dynamic = 'force-dynamic';

export default async function ShootsPage({ searchParams }: { searchParams: Promise<{ date?: string; category?: string; status?: string }> }) {
  const sp = await searchParams;
  const sheets = listCallSheets({ date: sp.date ?? null, category: sp.category ?? null, status: sp.status ?? null });
  const categories = listCategories();
  const rows = sheets.map((s) => {
    const occ = sheetOccupancy(s);
    const av = availabilityForNeeds(s.needs, occ.start, occ.end);
    return { ...s, occ, complete: av.complete, shortage: av.shortage };
  });
  return (
    <div>
      <h1>拍摄通告</h1>
      <nav className="filters">
        <Link href="/shoots">全部</Link>
        {categories.map((c) => <Link key={c} href={'/shoots?category=' + encodeURIComponent(c)}>{c}</Link>)}
        <Link href="/shoots?status=active">active</Link>
        <Link href="/shoots?status=cancelled">cancelled</Link>
      </nav>
      <form action="/shoots" method="get">
        <input type="date" name="date" defaultValue={sp.date ?? ''} />
        <button type="submit">按日期筛</button>
      </form>
      <p>共 {rows.length} 条</p>
      <table>
        <thead><tr><th>sheetId</th><th>标题</th><th>shootOn</th><th>占用区间</th><th>revision</th><th>status</th><th>齐套</th><th>缺件数</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.sheetId}>
              <td><Link href={'/shoots/' + encodeURIComponent(r.sheetId)}>{r.sheetId}</Link></td>
              <td>{r.title}</td>
              <td>{r.shootOn}</td>
              <td>{r.occ.start} → {r.occ.end}</td>
              <td>{r.revision}</td>
              <td>{r.status}</td>
              <td className={r.complete ? 'good' : 'bad'}>{r.complete ? '齐套' : '缺件'}</td>
              <td>{r.shortage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
