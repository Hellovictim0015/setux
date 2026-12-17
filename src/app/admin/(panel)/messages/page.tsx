import { query, Row } from '@/lib/db';
import { dateTime } from '@/lib/format';
import { markMessageRead } from '../../actions';

export default async function Messages() {
  const rows = await query<Row>('SELECT * FROM contact_messages ORDER BY is_read ASC, id DESC LIMIT 200');
  return (
    <>
      <div className="page-head"><div><div className="crumbs">एडमिन › संदेश</div><h1>वेबसाइट से आए संदेश</h1></div></div>
      {rows.length === 0 && <div className="card empty">अभी कोई संदेश नहीं</div>}
      {rows.map((m) => (
        <div key={m.id} className="card stack" style={{ gap: 8, borderColor: m.is_read ? undefined : '#9FD8AC' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span><b>{m.name}</b> <span className="muted small">{m.phone ?? ''} {m.email ?? ''}</span></span>
            <span className="row"><span className="badge">{m.subject ?? 'अन्य'}</span><span className="muted small">{dateTime(m.created_at)}</span></span>
          </div>
          {m.payment_id && <span className="small">Payment ID: <code>{m.payment_id}</code></span>}
          <p style={{ margin: 0, whiteSpace: 'pre-line', fontSize: 14, lineHeight: 1.6 }}>{m.message}</p>
          {!m.is_read && <form action={markMessageRead}><input type="hidden" name="id" value={m.id} /><button className="btn btn-sm" type="submit">पढ़ लिया</button></form>}
        </div>
      ))}
    </>
  );
}
