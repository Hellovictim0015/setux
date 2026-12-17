import Link from 'next/link';
import { query, Row } from '@/lib/db';
import { dateTime, rupee } from '@/lib/format';
import StatusBadge from '@/components/StatusBadge';

export default async function Orders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = ['paid', 'created', 'failed'].includes(sp.status ?? '') ? sp.status : null;
  const orders = await query<Row>(
    `SELECT o.*, u.name AS user_name, u.phone, e.title AS exam_title FROM orders o JOIN users u ON u.id = o.user_id JOIN exams e ON e.id = o.exam_id
     ${status ? 'WHERE o.status = ?' : ''} ORDER BY o.id DESC LIMIT 300`,
    status ? [status] : [],
  );
  const tab = (s: string | null, label: string) => <Link href={s ? `/admin/orders?status=${s}` : '/admin/orders'} className={status === s ? 'on' : undefined}>{label}</Link>;
  return (
    <>
      <div className="page-head"><div><div className="crumbs">एडमिन › ऑर्डर</div><h1>ऑर्डर / Razorpay भुगतान</h1></div>
        <span className="seg">{tab(null, 'सभी')}{tab('paid', 'सफल')}{tab('created', 'लंबित')}{tab('failed', 'असफल')}</span></div>
      <div className="card">
        {orders.length === 0 ? <div className="empty">कोई ऑर्डर नहीं</div> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>#</th><th>यूज़र</th><th>परीक्षा</th><th>राशि</th><th>स्थिति</th><th>Razorpay ऑर्डर / पेमेंट</th><th>बना</th><th>भुगतान</th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.id}><td>{o.id}</td><td><b>{o.user_name}</b><div className="muted small">{o.phone}</div></td><td className="wrap">{o.exam_title}</td>
                <td><b>{rupee(o.amount)}</b></td><td><StatusBadge status={o.status} /></td>
                <td className="small">{o.razorpay_order_id}<div className="muted">{o.razorpay_payment_id ?? '—'}</div></td>
                <td className="small muted">{dateTime(o.created_at)}</td><td className="small muted">{dateTime(o.paid_at)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
