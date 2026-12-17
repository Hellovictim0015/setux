import { query, Row } from '@/lib/db';
import { dateTime } from '@/lib/format';
import { assignExam, toggleUser, unassignExam } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim();
  const [users, exams, assigned] = await Promise.all([
    query<Row>(`SELECT u.*, (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id) AS exams, (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id) AS attempts
                FROM users u ${q ? 'WHERE u.name LIKE ? OR u.phone LIKE ? OR u.email LIKE ? OR u.prep_exam LIKE ?' : ''} ORDER BY u.id DESC LIMIT 300`, q ? [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`] : []),
    query<Row>('SELECT id, title FROM exams WHERE is_published = 1 ORDER BY title'),
    query<Row>('SELECT ue.user_id, e.id AS exam_id, e.title FROM user_exams ue JOIN exams e ON e.id = ue.exam_id ORDER BY ue.created_at DESC'),
  ]);
  const byUser = new Map<number, Row[]>();
  for (const a of assigned) byUser.set(a.user_id, [...(byUser.get(a.user_id) ?? []), a]);
  return (
    <>
      <div className="page-head"><div><div className="crumbs">एडमिन › यूज़र</div><h1>यूज़र ({users.length})</h1><span className="muted small">असाइन की गई परीक्षा उस यूज़र के ऐप में होम बैनर और नवीनतम परीक्षाओं में सबसे पहले दिखती है।</span></div>
        <form method="get" className="row"><input className="input" name="q" placeholder="नाम / मोबाइल / तैयारी" defaultValue={q} style={{ width: 240 }} /><button className="btn" type="submit">खोजें</button></form></div>
      <div className="card">
        {users.length === 0 ? <div className="empty">कोई यूज़र नहीं</div> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>#</th><th>नाम</th><th>मोबाइल / ईमेल</th><th>किसकी तैयारी</th><th>खरीदी परीक्षाएँ</th><th>टेस्ट दिए</th><th>जुड़े</th><th>परीक्षा असाइन करें</th><th></th></tr></thead>
            <tbody>{users.map((u) => {
              const mine = byUser.get(u.id) ?? [];
              return (
                <tr key={u.id}>
                  <td>{u.id}</td><td><b>{u.name}</b> {!u.is_active && <span className="badge badge-red">बंद</span>}</td>
                  <td>{u.phone}<div className="muted small">{u.email ?? ''}</div></td>
                  <td>{u.prep_exam ? <b style={{ color: '#2F8F46' }}>{u.prep_exam}</b> : <span className="muted small">अभी नहीं बताया</span>}</td>
                  <td>{u.exams}</td><td>{u.attempts}</td><td className="small muted">{dateTime(u.created_at)}</td>
                  <td style={{ minWidth: 260 }}>
                    <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                      {mine.map((a) => (
                        <form key={a.exam_id} action={unassignExam} className="inline-form">
                          <input type="hidden" name="user_id" value={u.id} /><input type="hidden" name="exam_id" value={a.exam_id} />
                          <button className="badge badge-green" type="submit" title="हटाएँ" style={{ cursor: 'pointer', border: 0 }}>{a.title} ✕</button>
                        </form>
                      ))}
                    </div>
                    <form action={assignExam} className="row" style={{ flexWrap: 'nowrap' }}><input type="hidden" name="user_id" value={u.id} />
                      <select name="exam_id" className="input" style={{ minHeight: 36, width: 190 }} aria-label="परीक्षा">{exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select>
                      <button className="btn btn-sm" type="submit">असाइन</button></form>
                  </td>
                  <td><form action={toggleUser} className="inline-form"><input type="hidden" name="id" value={u.id} /><button className={`btn btn-sm ${u.is_active ? 'btn-danger' : ''}`} type="submit">{u.is_active ? 'बंद करें' : 'चालू करें'}</button></form></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
