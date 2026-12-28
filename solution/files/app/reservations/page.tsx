import Link from 'next/link';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default function ReservationsPage() {
  const db = getDb();
  const rows = db.prepare('SELECT id, sheet_id AS sheetId, sheet_revision AS sheetRevision, status, created_by AS createdBy, created_at AS createdAt FROM reservations ORDER BY created_at DESC').all() as unknown as Array<{ id: string; sheetId: string; sheetRevision: number; status: string; createdBy: string; createdAt: string }>;
  return (
    <div>
      <h1>预占</h1>
      <p><Link href="/shoots">去拍摄通告</Link></p>
      <table>
        <thead><tr><th>id</th><th>sheetId</th><th>revision</th><th>状态</th><th>创建</th><th>时间</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.id}</td><td>{r.sheetId}</td><td>{r.sheetRevision}</td><td>{r.status}</td><td>{r.createdBy}</td><td>{r.createdAt}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
