import Link from 'next/link';
import { query, Row } from '@/lib/db';
import { STAGE_LABEL, Stage } from '@/lib/exam';
import Icon, { I } from '@/components/Icon';
import ConfirmButton from '@/components/ConfirmButton';
import { createPaper, deletePaper } from '../../actions';

export default async function PyqPage({ searchParams }: { searchParams: Promise<{ exam?: string; stage?: string; deleted?: string; error?: string }> }) {
  const sp = await searchParams;
  const examId = Number(sp.exam || 0);
  const where: string[] = [];
  const params: unknown[] = [];
  if (examId) { where.push('p.exam_id = ?'); params.push(examId); }
  if (sp.stage === 'pre' || sp.stage === 'mains') { where.push('p.stage = ?'); params.push(sp.stage); }
  const [papers, exams] = await Promise.all([
    query<Row>(`SELECT p.*, e.title AS exam_title, (SELECT COUNT(*) FROM questions q WHERE q.paper_id = p.id) AS qcount
                FROM pyq_papers p JOIN exams e ON e.id = p.exam_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.year DESC, p.id DESC`, params),
    query<Row>('SELECT id, title, has_pre_mains FROM exams ORDER BY title'),
  ]);
  const selected = exams.find((e) => e.id === examId);
  const years = Array.from({ length: 15 }, (_, i) => new Date().getFullYear() - i);
  const filter = (st?: string) => `/admin/pyq?${examId ? `exam=${examId}&` : ''}${st ? `stage=${st}` : ''}`;
  return (
    <>
      <div className="page-head">
        <div><div className="crumbs"><Link href="/admin/exams">परीक्षाएँ</Link>{selected && <> › <Link href={`/admin/exams/${selected.id}`}>{selected.title}</Link></>} › पिछले वर्ष के प्रश्न</div>
          <h1>पिछले वर्ष के प्रश्न पत्र (PYQ)</h1><span className="muted small">ये पेपर ऐप और वेबसाइट में परीक्षा पेज के "पिछले वर्षों के प्रश्न" सेक्शन में दिखेंगे</span></div>
        <form method="get" className="row">
          <select className="input" name="exam" defaultValue={examId || ''} style={{ width: 260 }}><option value="">सभी परीक्षाएँ</option>{exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select>
          <button className="btn" type="submit">दिखाएँ</button>
        </form>
      </div>
      {sp.deleted && <div className="alert alert-ok">पेपर हटा दिया गया</div>}
      {sp.error && <div className="alert alert-err">साल चुनें</div>}
      <div className="cols">
        <div className="card col-main">
          <div className="card-head">
            <h2 style={{ margin: 0 }}>प्रश्न पत्र ({papers.length})</h2>
            <span className="seg"><Link href={filter()} className={!sp.stage ? 'on' : undefined}>सभी</Link><Link href={filter('pre')} className={sp.stage === 'pre' ? 'on' : undefined}>Pre</Link><Link href={filter('mains')} className={sp.stage === 'mains' ? 'on' : undefined}>Mains</Link></span>
          </div>
          {papers.length === 0 ? <div className="empty">अभी कोई प्रश्न पत्र नहीं</div> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>साल</th><th>परीक्षा</th><th>शिफ़्ट / तारीख</th><th>चरण</th><th>प्रश्न</th><th>स्थिति</th><th></th></tr></thead>
                <tbody>
                  {papers.map((p) => (
                    <tr key={p.id}>
                      <td><span style={{ fontSize: 17, fontWeight: 800 }}>{p.year}</span></td>
                      <td className="wrap small">{p.exam_title}</td>
                      <td className="muted">{p.shift ?? '—'}</td>
                      <td><span className={`badge ${p.stage === 'mains' ? 'badge-yellow' : 'badge-green'}`}>{p.stage === 'single' ? 'एक चरण' : STAGE_LABEL[p.stage as Stage]}</span></td>
                      <td><b>{p.qcount}</b></td>
                      <td><span className={`badge ${p.is_published ? 'badge-solid' : ''}`}>{p.is_published ? 'प्रकाशित' : 'ड्राफ़्ट'}</span>{!!p.is_free && <span className="badge badge-blue" style={{ marginLeft: 4 }}>मुफ़्त</span>}</td>
                      <td><span className="row" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <Link href={`/admin/pyq/${p.id}#editor`} className="btn btn-primary btn-sm"><Icon d={I.plus} color="#fff" size={14} />प्रश्न जोड़ें</Link>
                        <Link href={`/admin/pyq/${p.id}#json`} className="icon-btn" aria-label="JSON अपलोड"><Icon d={I.json} size={16} /></Link>
                        <form action={deletePaper} className="inline-form"><input type="hidden" name="id" value={p.id} /><ConfirmButton className="icon-btn" message="यह प्रश्न पत्र और इसके सभी प्रश्न हटाएँ?"><Icon d={I.trash} size={16} color="#B42318" /></ConfirmButton></form>
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <form action={createPaper} className="card stack col-side">
          <h2 style={{ margin: 0 }}>नया प्रश्न पत्र जोड़ें</h2>
          <label className="field">परीक्षा<select name="exam_id" required defaultValue={examId || ''}><option value="" disabled>परीक्षा चुनें</option>{exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
          <div className="grid-2">
            <label className="field">साल<select name="year" defaultValue={years[1]}>{years.map((y) => <option key={y}>{y}</option>)}</select></label>
            <label className="field">शिफ़्ट / तारीख<input name="shift" placeholder="जैसे: शिफ़्ट 1" /></label>
          </div>
          <label className="field">चरण <small>Pre/Mains बंद वाली परीक्षा के लिए "एक चरण" चुनें</small>
            <select name="stage" defaultValue={selected ? (selected.has_pre_mains ? 'pre' : 'single') : 'single'}><option value="single">एक चरण</option><option value="pre">प्रारंभिक (Pre)</option><option value="mains">मुख्य (Mains)</option></select>
          </label>
          <label className="field">समय (मिनट)<input type="number" min="1" name="duration_minutes" defaultValue={60} /></label>
          <label className="check"><input type="checkbox" name="is_free" /> मुफ़्त पेपर (बिना खरीदे भी खुलेगा)</label>
          <label className="check"><input type="checkbox" name="is_published" defaultChecked /> प्रकाशित करें</label>
          <span className="muted small">पेपर बनाने के बाद उसमें प्रश्न JSON से एक साथ, या फ़ॉर्म से एक-एक करके डालें।</span>
          <button className="btn btn-primary" type="submit"><Icon d={I.plus} color="#fff" />प्रश्न पत्र बनाएँ</button>
        </form>
      </div>
    </>
  );
}
