/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { query, Row } from '@/lib/db';
import { rupee } from '@/lib/format';
import ExamForm from '@/components/ExamForm';
import Icon, { I } from '@/components/Icon';
import { createExam } from '../../actions';

const SOFT = ['#E7F6EB', '#FFF4E0', '#FDECEE', '#E8F1FB'];
const FG = ['#2F8F46', '#9A5B00', '#B42318', '#1F5FA8'];

export default async function Exams({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; deleted?: string; error?: string }> }) {
  const sp = await searchParams;
  const where: string[] = [];
  const params: unknown[] = [];
  if (sp.q) { where.push('e.title LIKE ?'); params.push(`%${sp.q}%`); }
  if (sp.category) { where.push('e.category_id = ?'); params.push(Number(sp.category)); }
  const [exams, cats] = await Promise.all([
    query<Row>(`SELECT e.*, c.name AS category_name,
                  (SELECT COUNT(*) FROM subjects s WHERE s.exam_id = e.id) AS subjects,
                  (SELECT COUNT(*) FROM questions q JOIN subjects s ON s.id = q.subject_id WHERE s.exam_id = e.id) AS mcq,
                  (SELECT COUNT(*) FROM pyq_papers p WHERE p.exam_id = e.id) AS pyq,
                  (SELECT COUNT(*) FROM enrollments en WHERE en.exam_id = e.id) AS students
                FROM exams e LEFT JOIN categories c ON c.id = e.category_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY e.id DESC`, params),
    query<Row>('SELECT id, name FROM categories ORDER BY home_order, name'),
  ]);
  return (
    <>
      <div className="page-head">
        <div><div className="crumbs">एडमिन › परीक्षाएँ</div><h1>परीक्षाएँ</h1><span className="muted small">परीक्षा पर क्लिक करके उसके विषय, MCQ और PYQ जोड़ें</span></div>
        <form method="get" className="row">
          <input className="input" name="q" placeholder="नाम से खोजें" defaultValue={sp.q ?? ''} style={{ width: 200 }} />
          <select className="input" name="category" defaultValue={sp.category ?? ''} style={{ width: 170 }}><option value="">सभी श्रेणियाँ</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="btn" type="submit">खोजें</button>
        </form>
      </div>
      {sp.deleted && <div className="alert alert-ok">परीक्षा हटा दी गई</div>}
      {sp.error && <div className="alert alert-err">परीक्षा का नाम डालें</div>}
      <div className="cols">
        <div className="col-main" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 16 }}>
          {exams.length === 0 && <div className="card empty" style={{ gridColumn: '1 / -1' }}>अभी कोई परीक्षा नहीं — दाईं ओर से पहली परीक्षा बनाएँ</div>}
          {exams.map((e, i) => (
            <Link key={e.id} href={`/admin/exams/${e.id}`} className="exam-card" style={{ borderRadius: 20 }}>
              <span className="img" style={{ height: 140, background: SOFT[i % 4], color: FG[i % 4] }}>
                {e.image ? <img src={e.image} alt="" /> : <Icon d={I.img} size={28} color={FG[i % 4]} />}
                <span className="tag" style={{ color: e.is_published ? '#fff' : '#5E6A62', background: e.is_published ? '#45B058' : '#fff' }}>{e.is_published ? 'प्रकाशित' : 'ड्राफ़्ट'}</span>
                <span className="mode">{e.has_pre_mains ? 'Pre + Mains' : 'एक चरण'}</span>
              </span>
              <span className="body">
                <span className="cat">{e.category_name ?? 'बिना श्रेणी'}</span>
                <h3 style={{ fontSize: 15 }}>{e.title}</h3>
                <span className="meta">{e.subjects} विषय · {e.mcq} MCQ · {e.pyq} PYQ · {e.students} छात्र</span>
                <span className="foot"><span className="price">{Number(e.price) > 0 ? rupee(e.price) : 'मुफ़्त'}</span><span className="small" style={{ fontWeight: 600, color: '#2F8F46' }}>खोलें →</span></span>
              </span>
            </Link>
          ))}
        </div>
        <div className="card col-side">
          <h2>नई परीक्षा जोड़ें</h2>
          <ExamForm action={createExam} categories={cats} submit="परीक्षा बनाएँ और विषय जोड़ें →" />
        </div>
      </div>
    </>
  );
}
