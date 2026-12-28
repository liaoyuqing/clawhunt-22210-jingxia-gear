import { listCategories, listGear } from '@/lib/repo';

export const dynamic = 'force-dynamic';

export default async function GearPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const sp = await searchParams;
  const gear = listGear({ category: sp.category ?? null, q: sp.q ?? null });
  const categories = listCategories();
  return (
    <div>
      <h1>器材总览</h1>
      <nav className="filters">
        <a href="/gear">全部</a>
        {categories.map((c) => <a key={c} href={'/gear?category=' + encodeURIComponent(c)}>{c}</a>)}
      </nav>
      <form action="/gear" method="get">
        <input name="q" defaultValue={sp.q ?? ''} aria-label="按名称或序列号搜索" />
        <button type="submit">搜索</button>
      </form>
      <p>共 {gear.length} 件</p>
      <table>
        <thead><tr><th>编号</th><th>序列号</th><th>名称</th><th>类别</th><th>状态</th></tr></thead>
        <tbody>
          {gear.map((g) => (
            <tr key={g.id}><td>{g.id}</td><td>{g.serialNo}</td><td>{g.name}</td><td>{g.category}</td><td>{g.status}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
