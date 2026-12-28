import { listDirectOrders, listMaintenance } from '@/lib/repo';

export const dynamic = 'force-dynamic';

export default function OrdersPage() {
  const orders = listDirectOrders();
  const maintenance = listMaintenance();
  return (
    <div>
      <h1>直属单</h1>
      <table>
        <thead><tr><th>单号</th><th>客户</th><th>器材</th><th>开始</th><th>结束</th><th>状态</th><th>备注</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}><td>{o.orderNo}</td><td>{o.customer}</td><td>{o.gearId}</td><td>{o.startDate}</td><td>{o.endDate}</td><td>{o.status}</td><td>{o.note}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>维修封锁</h2>
      <table>
        <thead><tr><th>编号</th><th>器材</th><th>开始</th><th>结束</th><th>原因</th></tr></thead>
        <tbody>
          {maintenance.map((m) => (
            <tr key={m.id}><td>{m.id}</td><td>{m.gearId}</td><td>{m.startDate}</td><td>{m.endDate}</td><td>{m.reason}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
