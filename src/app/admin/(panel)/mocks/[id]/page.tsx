import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query, queryOne, Row } from '@/lib/db';
import { Stage, stageSettings, STAGE_LABEL } from '@/lib/exam';
import { JsonImportCard, QuestionForm, QuestionList } from '@/components/QuestionEditor';
import ConfirmButton from '@/components/ConfirmButton';
import Icon, { I } from '@/components/Icon';
import { deleteMock, updateMock } from '../../../actions';

export const dynamic = 'force-dynamic';
type SP = { saved?: string; error?: string; imported?: string; errors?: string; err_count?: string };

export default async function MockPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const m = await queryOne<Row>('SELECT m.*, e.title AS exam_title, e.has_pre_mains FROM mock_tests m JOIN exams e ON e.id = m.exam_id WHERE m.id = ?', [Number((await params).id)]);
  if (!m) notFound();
  const [questions, st] = await Promise.all([
    query<Row>('SELECT * FROM questions WHERE mock_id = ? ORDER BY sort_order ASC, id ASC', [m.id]),
    stageSettings(m.exam_id, m.stage as Stage),
  ]);
  const name = `${m.exam_title} · ${m.title}`;
  const back = `/admin/exams/${m.exam_id}?stage=${m.stage}#mocks`;
  return (
    <>
      <div className="page-head">
        <div><div className="crumbs"><Link href="/admin/exams">परीक्षाएँ</Link> › <Link href={back}>{m.exam_title}</Link> › मॉक टेस्ट › {m.title}</div><h1>{name}</h1>
          <span className="muted small">{questions.length} प्रश्न जोड़े गए{m.has_pre_mains ? ` · ${STAGE_LABEL[m.stage as Stage]}` : ''} · जितने चाहें उतने प्रश्न डालें</span></div>
        <span className="row"><Link href={back} className="btn">← सभी मॉक टेस्ट</Link><a href="#json" className="btn"><Icon d={I.upload} />JSON से अपलोड</a></span>
      </div>
      {sp.saved === 'created' && <div className="alert alert-ok">मॉक टेस्ट बन गया — अब JSON से या फ़ॉर्म से प्रश्न डालें।</div>}
      {sp.saved === 'question' && <div className="alert alert-ok">प्रश्न सेव हो गया</div>}
      {sp.saved === 'mock' && <div className="alert alert-ok">मॉक टेस्ट सेव हो गया</div>}
      {sp.error === 'question' && <div className="alert alert-err">प्रश्न का टेक्स्ट या इमेज डालें</div>}
      {sp.error === 'options' && <div className="alert alert-err">चारों विकल्पों में टेक्स्ट या इमेज होनी चाहिए</div>}
      {sp.error === 'question_en' && <div className="alert alert-err">English प्रश्न भी डालें (या &quot;English वेरिएंट बंद करें&quot; चुनें)</div>}
      {sp.error === 'options_en' && <div className="alert alert-err">चारों विकल्प English में भी डालें</div>}
      {sp.error === 'explanation_en' && <div className="alert alert-err">व्याख्या हिंदी और English दोनों में डालें</div>}
      {!m.is_published && <div className="alert alert-info">यह टेस्ट अभी ड्राफ़्ट है — यूज़र को नहीं दिखेगा।</div>}
      <JsonImportCard owner={{ mock_id: m.id }} target={`${name} में जुड़ेंगे`} result={sp} />
      <div className="cols">
        <div className="col-main" style={{ flex: '3 1 560px' }}>
          <QuestionForm owner={{ mock_id: m.id }} defaults={{ marks: st.default_marks, negative: st.default_negative }} nextNo={questions.length + 1} />
        </div>
        <div className="col-side stack" style={{ flex: '2 1 340px' }}>
          <QuestionList questions={questions} title="इस टेस्ट के प्रश्न" />
          <form action={updateMock} className="card stack">
            <h2 style={{ margin: 0 }}>टेस्ट की सेटिंग</h2>
            <input type="hidden" name="id" value={m.id} />
            <label className="field">नाम — हिंदी<input name="title" defaultValue={m.title} required /></label>
            <label className="field">Name — English <small>ऐप इंग्लिश में हो तो यह दिखेगा</small><input name="title_en" defaultValue={m.title_en ?? ''} placeholder="e.g. Mock Test 1" /></label>
            <div className="grid-2">
              <label className="field">समय (मिनट)<input type="number" min="1" name="duration_minutes" defaultValue={m.duration_minutes} /></label>
              <label className="field">क्रम<input type="number" name="sort_order" defaultValue={m.sort_order} /></label>
            </div>
            <label className="check"><input type="checkbox" name="is_free" defaultChecked={!!m.is_free} /> मुफ़्त टेस्ट (बिना खरीदे खुलेगा)</label>
            <label className="check"><input type="checkbox" name="is_published" defaultChecked={!!m.is_published} /> प्रकाशित</label>
            <button className="btn" type="submit">सेव करें</button>
          </form>
          <form action={deleteMock} className="inline-form"><input type="hidden" name="id" value={m.id} /><ConfirmButton message="यह मॉक टेस्ट और इसके सभी प्रश्न हटाएँ?">मॉक टेस्ट हटाएँ</ConfirmButton></form>
        </div>
      </div>
    </>
  );
}
