import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query, queryOne, Row } from '@/lib/db';
import { STAGE_LABEL, Stage, stageSettings } from '@/lib/exam';
import { JsonImportCard, QuestionForm, QuestionList } from '@/components/QuestionEditor';
import Icon, { I } from '@/components/Icon';
import { updateSubject } from '../../../actions';

type SP = { saved?: string; error?: string; imported?: string; errors?: string; err_count?: string };

export default async function SubjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const s = await queryOne<Row>(
    'SELECT s.*, e.title AS exam_title, e.has_pre_mains FROM subjects s JOIN exams e ON e.id = s.exam_id WHERE s.id = ?',
    [Number((await params).id)],
  );
  if (!s) notFound();
  const [questions, st] = await Promise.all([
    query<Row>('SELECT * FROM questions WHERE subject_id = ? ORDER BY sort_order ASC, id ASC', [s.id]),
    stageSettings(s.exam_id, s.stage as Stage),
  ]);
  const per = Number(s.questions_per_test);
  const stageName = s.has_pre_mains ? STAGE_LABEL[s.stage as Stage] : '';
  return (
    <>
      <div className="page-head">
        <div>
          <div className="crumbs"><Link href="/admin/exams">परीक्षाएँ</Link> › <Link href={`/admin/exams/${s.exam_id}?stage=${s.stage}`}>{s.exam_title}</Link>{stageName && ` › ${stageName}`} › {s.name}</div>
          <h1>MCQ जोड़ें</h1>
          <span className="muted small">{s.name} — {questions.length} प्रश्न जोड़े गए · हर मॉक टेस्ट में {per}</span>
        </div>
        <a href="#json" className="btn"><Icon d={I.upload} />JSON से अपलोड</a>
      </div>
      {sp.saved === 'question' && <div className="alert alert-ok">प्रश्न सेव हो गया</div>}
      {sp.saved === 'subject' && <div className="alert alert-ok">विषय सेव हो गया</div>}
      {sp.error === 'question' && <div className="alert alert-err">प्रश्न का टेक्स्ट या इमेज डालें</div>}
      {sp.error === 'options' && <div className="alert alert-err">चारों विकल्पों में टेक्स्ट या इमेज होनी चाहिए</div>}
      {sp.error === 'question_en' && <div className="alert alert-err">English प्रश्न भी डालें (या &quot;English वेरिएंट बंद करें&quot; चुनें)</div>}
      {sp.error === 'options_en' && <div className="alert alert-err">चारों विकल्प English में भी डालें</div>}
      {sp.error === 'explanation_en' && <div className="alert alert-err">व्याख्या हिंदी और English दोनों में डालें</div>}
      {sp.error === 'correct' && <div className="alert alert-err">सही उत्तर चुनें</div>}

      <JsonImportCard owner={{ subject_id: s.id }} target={`${s.name} में जुड़ेंगे`} result={sp} />
      <div className="cols">
        <div className="col-main" style={{ flex: '3 1 560px' }}>
          <QuestionForm owner={{ subject_id: s.id }} defaults={{ marks: st.default_marks, negative: st.default_negative }} nextNo={questions.length + 1} />
        </div>
        <div className="col-side stack" style={{ flex: '2 1 340px' }}>
          <QuestionList questions={questions} target={per} title="इस विषय के प्रश्न" />
          <form action={updateSubject} className="card stack">
            <h2 style={{ margin: 0 }}>विषय की सेटिंग</h2>
            <input type="hidden" name="id" value={s.id} />
            <label className="field">विषय का नाम — हिंदी<input name="name" defaultValue={s.name} required /></label>
            <label className="field">Subject name — English <small>ऐप इंग्लिश में हो तो यह दिखेगा</small><input name="name_en" defaultValue={s.name_en ?? ''} placeholder="e.g. General Awareness" /></label>
            <div className="grid-2">
              <label className="field">हर टेस्ट में प्रश्न<input type="number" min="1" name="questions_per_test" defaultValue={per} /></label>
              <label className="field">क्रम<input type="number" name="sort_order" defaultValue={s.sort_order} /></label>
            </div>
            <button className="btn" type="submit">सेव करें</button>
          </form>
        </div>
      </div>
    </>
  );
}
