import Link from 'next/link';
import { query, queryOne, Row } from '@/lib/db';
import { dateTime, rupee } from '@/lib/format';
import StatusBadge from '@/components/StatusBadge';
import Icon, { I } from '@/components/Icon';

const DAY = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const COLORS = ['#45B058', '#F5A524', '#1F5FA8', '#E5484D', '#7FD394', '#8E5BD6'];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const [c, revenue, todayTests, paidUsers, triedFree, signups, buyers, catSales, recent] = await Promise.all([
    queryOne<Row>(`SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM exams) AS exams,
                   (SELECT COUNT(*) FROM questions) AS questions, (SELECT COUNT(*) FROM pyq_papers) AS papers`),
    queryOne<Row>("SELECT COALESCE(SUM(amount), 0) AS total FROM orders WHERE status = 'paid'"),
    queryOne<Row>('SELECT COUNT(*) AS n FROM attempts WHERE DATE(created_at) = CURDATE()'),
    queryOne<Row>('SELECT COUNT(DISTINCT user_id) AS n FROM enrollments'),
    queryOne<Row>('SELECT COUNT(DISTINCT a.user_id) AS n FROM attempts a WHERE a.user_id NOT IN (SELECT user_id FROM enrollments)'),
    query<Row>('SELECT DATE(created_at) AS d, COUNT(*) AS n FROM users WHERE created_at >= CURDATE() - INTERVAL 6 DAY GROUP BY DATE(created_at)'),
    query<Row>("SELECT DATE(paid_at) AS d, COUNT(*) AS n FROM orders WHERE status = 'paid' AND paid_at >= CURDATE() - INTERVAL 6 DAY GROUP BY DATE(paid_at)"),
    query<Row>(`SELECT COALESCE(cat.name, 'बिना श्रेणी') AS name, COUNT(*) AS n FROM orders o JOIN exams e ON e.id = o.exam_id
                LEFT JOIN categories cat ON cat.id = e.category_id WHERE o.status = 'paid' GROUP BY cat.name ORDER BY n DESC LIMIT 6`),
    query<Row>(`SELECT o.id, o.amount, o.status, o.created_at, u.name AS user_name, u.phone, e.title AS exam_title
                FROM orders o JOIN users u ON u.id = o.user_id JOIN exams e ON e.id = o.exam_id ORDER BY o.id DESC LIMIT 6`),
  ]);

  const totalUsers = Number(c?.users ?? 0);
  const paid = Number(paidUsers?.n ?? 0);
  const free = Number(triedFree?.n ?? 0);
  const pct = (n: number) => (totalUsers ? Math.round((n / totalUsers) * 100) : 0);
  const paidPct = pct(paid), freePct = pct(free), restPct = Math.max(0, 100 - paidPct - freePct);

  const key = (d: unknown) => new Date(d as string).toISOString().slice(0, 10);
  const sMap = new Map(signups.map((r) => [key(r.d), Number(r.n)]));
  const bMap = new Map(buyers.map((r) => [key(r.d), Number(r.n)]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(); dt.setDate(dt.getDate() - (6 - i));
    const k = dt.toISOString().slice(0, 10);
    return { label: DAY[dt.getDay()], s: sMap.get(k) ?? 0, b: bMap.get(k) ?? 0 };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.s));
  const totalSales = catSales.reduce((a, r) => a + Number(r.n), 0);

  const kpis = [
    { label: 'कुल यूज़र', value: totalUsers.toLocaleString('en-IN'), icon: I.users, soft: '#E7F6EB', fg: '#2F8F46' },
    { label: 'पेड यूज़र', value: paid.toLocaleString('en-IN'), icon: I.star, soft: '#FFF4E0', fg: '#9A5B00' },
    { label: 'कुल आय', value: rupee(revenue?.total), icon: I.rupee, soft: '#E8F1FB', fg: '#1F5FA8' },
    { label: 'आज दिए गए टेस्ट', value: Number(todayTests?.n ?? 0).toLocaleString('en-IN'), icon: I.file, soft: '#FDECEE', fg: '#B42318' },
  ];

  return (
    <>
      <div className="page-head">
        <div><h1>डैशबोर्ड</h1><span className="muted small">{c?.exams ?? 0} परीक्षाएँ · {c?.questions ?? 0} MCQ · {c?.papers ?? 0} PYQ पेपर</span></div>
        <div className="row"><Link href="/admin/exams" className="btn btn-primary"><Icon d={I.plus} color="#fff" />नई परीक्षा</Link></div>
      </div>
      {sp.error === 'permission' && <div className="alert alert-err">यह काम सिर्फ़ सुपर एडमिन कर सकते हैं</div>}

      <div className="stats">
        {kpis.map((k) => (
          <div className="stat" key={k.label}>
            <span className="ic" style={{ background: k.soft }}><Icon d={k.icon} size={21} color={k.fg} /></span>
            <div><div className="v">{k.value}</div><div className="l">{k.label}</div></div>
          </div>
        ))}
      </div>

      <div className="cols">
        <div className="card" style={{ flex: '1 1 320px' }}>
          <div className="card-head"><h2>फ्री बनाम पेड यूज़र</h2><span className="muted small">अनुपात</span></div>
          <div className="row" style={{ gap: 24 }}>
            <div role="img" aria-label={`पेड ${paidPct}%`} style={{ width: 170, height: 170, borderRadius: '50%', background: `conic-gradient(#45B058 0 ${paidPct}%, #F5A524 ${paidPct}% ${paidPct + freePct}%, #DDEFE2 ${paidPct + freePct}% 100%)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 118, height: 118, borderRadius: '50%', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{paidPct}%</span><span className="muted" style={{ fontSize: 11.5 }}>पेड यूज़र</span>
              </div>
            </div>
            <div className="stack" style={{ gap: 12, fontSize: 13.5 }}>
              <span className="row"><span style={{ width: 12, height: 12, borderRadius: 4, background: '#45B058' }} />पेड यूज़र <b style={{ marginLeft: 'auto', paddingLeft: 16 }}>{paidPct}%</b></span>
              <span className="row"><span style={{ width: 12, height: 12, borderRadius: 4, background: '#F5A524' }} />सिर्फ़ फ्री टेस्ट दिया <b style={{ marginLeft: 'auto', paddingLeft: 16 }}>{freePct}%</b></span>
              <span className="row"><span style={{ width: 12, height: 12, borderRadius: 4, background: '#DDEFE2', border: '1px solid #BEE6C8' }} />सिर्फ़ रजिस्टर <b style={{ marginLeft: 'auto', paddingLeft: 16 }}>{restPct}%</b></span>
            </div>
          </div>
        </div>
        <div className="card" style={{ flex: '2 1 460px' }}>
          <div className="card-head"><h2>नए यूज़र — पिछले 7 दिन</h2>
            <span className="row muted" style={{ fontSize: 12, gap: 14 }}><span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#45B058' }} />रजिस्टर</span><span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#F5A524' }} />खरीदार</span></span>
          </div>
          <div style={{ height: 200, display: 'flex', alignItems: 'flex-end', gap: 14, borderBottom: '1px solid #E3E8E4' }}>
            {days.map((d, i) => (
              <div key={i} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
                <span className="muted" style={{ fontSize: 11, fontWeight: 600 }}>{d.s}</span>
                <div style={{ width: '100%', display: 'flex', gap: 4, alignItems: 'flex-end', height: `${Math.max(3, (d.s / maxDay) * 85)}%` }}>
                  <div style={{ flex: 1, height: '100%', background: '#45B058', borderRadius: '6px 6px 0 0' }} />
                  <div style={{ flex: 1, height: `${d.s ? Math.min(100, (d.b / d.s) * 100) : 0}%`, background: '#F5A524', borderRadius: '6px 6px 0 0' }} />
                </div>
              </div>
            ))}
          </div>
          <div className="muted" style={{ display: 'flex', gap: 14, fontSize: 11.5, marginTop: 8 }}>{days.map((d, i) => <span key={i} style={{ flex: 1, textAlign: 'center' }}>{d.label}</span>)}</div>
        </div>
      </div>

      <div className="cols">
        <div className="card stack" style={{ flex: '1 1 320px' }}>
          <h2 style={{ margin: 0 }}>श्रेणी अनुसार बिक्री</h2>
          {catSales.length === 0 && <div className="empty">अभी कोई बिक्री नहीं</div>}
          {catSales.map((r, i) => {
            const p = totalSales ? Math.round((Number(r.n) / totalSales) * 100) : 0;
            return (
              <div key={r.name} className="stack" style={{ gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5 }}><span>{r.name}</span><b>{p}%</b></div>
                <div className="bar"><span style={{ width: `${p}%`, background: COLORS[i % COLORS.length] }} /></div>
              </div>
            );
          })}
        </div>
        <div className="card" style={{ flex: '2 1 460px' }}>
          <div className="card-head"><h2>हाल के ऑर्डर</h2><Link href="/admin/orders" className="small">सभी देखें →</Link></div>
          {recent.length === 0 ? <div className="empty">अभी कोई ऑर्डर नहीं</div> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>यूज़र</th><th>परीक्षा</th><th>राशि</th><th>स्थिति</th><th>समय</th></tr></thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td><b>{o.user_name}</b><div className="muted small">{o.phone}</div></td>
                      <td className="wrap muted">{o.exam_title}</td>
                      <td><b>{rupee(o.amount)}</b></td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="small muted">{dateTime(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
