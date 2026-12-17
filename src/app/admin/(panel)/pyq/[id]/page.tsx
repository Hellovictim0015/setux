import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query, queryOne, Row } from '@/lib/db';
import { Stage, stageSettings } from '@/lib/exam';
import { JsonImportCard, QuestionForm, QuestionList } from '@/components/QuestionEditor';
import Icon, { I } from '@/components/Icon';
import { updatePaper } from '../../../actions';

type SP = { saved?: string; error?: string; imported?: string; errors?: string; err_count?: string };

export default async function PaperPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const p = await queryOne<Row>('SELECT p.*, e.title AS exam_title FROM pyq_papers p JOIN exams e ON e.id = p.exam_id WHERE p.id = ?', [Number((await params).id)]);
  if (!p) notFound();
  const [questions, st] = await Promise.all([
    query<Row>('SELECT * FROM questions WHERE paper_id = ? ORDER BY sort_order ASC, id ASC', [p.id]),
    stageSettings(p.exam_id, p.stage as Stage),
  ]);
  const name = `${p.exam_title} · ${p.year}${p.shift ? ' · ' + p.shift : ''}`;
  return (
    <>
      <div className="page-head">
        <div><div className="crumbs"><Link href="/admin/exams">परीक्षाएँ</Link> › <Link href={`/admin/pyq?exam=${p.exam_id}`}>PYQ</Link> › {p.year}</div><h1>{name}</h1><span className="muted small">{questions.length} प्रश्न जोड़े गए</span></div>
        <a href="#json" className="btn"><Icon d={I.upload} />JSON से अपलोड</a>
      </div>
      {sp.saved === 'created' && <div className="alert alert-ok">प्रश्न पत्र बन गया — अब JSON से या फ़ॉर्म से प्रश्न डालें।</div>}
      {sp.saved === 'question' && <div className="alert alert-ok">प्रश्न सेव हो गया</div>}
      {sp.saved === 'paper' && <div className="alert alert-ok">पेपर सेव हो गया</div>}
      {sp.error === 'question' && <div className="alert alert-err">प्रश्न का टेक्स्ट या इमेज डालें</div>}
      {sp.error === 'options' && <div className="alert alert-err">चारों विकल्पों में टेक्स्ट या इमेज होनी चाहिए</div>}
      {sp.error === 'question_en' && <div className="alert alert-err">English प्रश्न भी डालें (या &quot;English वेरिएंट बंद करें&quot; चुनें)</div>}
      {sp.error === 'options_en' && <div className="alert alert-err">चारों विकल्प English में भी डालें</div>}
      {sp.error === 'explanation_en' && <div className="alert alert-err">व्याख्या हिंदी और English दोनों में डालें</div>}
      <JsonImportCard owner={{ paper_id: p.id }} target={`${name} में जुड़ेंगे`} result={sp} />
      <div className="cols">
        <div className="col-main" style={{ flex: '3 1 560px' }}>
          <QuestionForm owner={{ paper_id: p.id }} defaults={{ marks: st.default_marks, negative: st.default_negative }} nextNo={questions.length + 1} />
        </div>
        <div className="col-side stack" style={{ flex: '2 1 340px' }}>
          <QuestionList questions={questions} title="इस पेपर के प्रश्न" />
          <form action={updatePaper} className="card stack">
            <h2 style={{ margin: 0 }}>पेपर की सेटिंग</h2>
            <input type="hidden" name="id" value={p.id} />
            <div className="grid-2">
              <label className="field">साल<input type="number" name="year" defaultValue={p.year} /></label>
              <label className="field">शिफ़्ट / तारीख<input name="shift" defaultValue={p.shift ?? ''} /></label>
              <label className="field">चरण<select name="stage" defaultValue={p.stage}><option value="single">एक चरण</option><option value="pre">प्रारंभिक</option><option value="mains">मुख्य</option></select></label>
              <label className="field">समय (मिनट)<input type="number" name="duration_minutes" defaultValue={p.duration_minutes} /></label>
            </div>
            <label className="check"><input type="checkbox" name="is_free" defaultChecked={!!p.is_free} /> मुफ़्त पेपर</label>
            <label className="check"><input type="checkbox" name="is_published" defaultChecked={!!p.is_published} /> प्रकाशित</label>
            <button className="btn" type="submit">सेव करें</button>
          </form>
        </div>
      </div>
    </>
  );
}
