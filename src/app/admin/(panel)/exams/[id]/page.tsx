import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query, queryOne, Row } from '@/lib/db';
import { rupee } from '@/lib/format';
import { asStage, mockTestCount, STAGE_LABEL, stagesFor, stageSettings, subjectsWithCounts } from '@/lib/exam';
import Img from '@/components/Img';
import ExamForm from '@/components/ExamForm';
import ConfirmButton from '@/components/ConfirmButton';
import Icon, { I } from '@/components/Icon';
import { createMock, createSubject, deleteExam, deleteSubject, saveStageSettings, togglePreMains, updateExam } from '../../../actions';

const SOFT = ['#E7F6EB', '#FFF4E0', '#E8F1FB', '#FDECEE', '#EFE9FB'];
const FG = ['#2F8F46', '#9A5B00', '#1F5FA8', '#B42318', '#6941C6'];

export default async function ExamAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ stage?: string; saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const exam = await queryOne<Row>('SELECT e.*, c.name AS category_name FROM exams e LEFT JOIN categories c ON c.id = e.category_id WHERE e.id = ?', [Number((await params).id)]);
  if (!exam) notFound();
  const stages = stagesFor(exam as { has_pre_mains: number });
  const stage = stages.includes(asStage(sp.stage)) ? asStage(sp.stage) : stages[0];
  const [subjects, settings, cats, pyqCount] = await Promise.all([
    subjectsWithCounts(exam.id, stage),
    stageSettings(exam.id, stage),
    query<Row>('SELECT id, name FROM categories ORDER BY home_order, name'),
    queryOne<Row>('SELECT COUNT(*) AS n FROM pyq_papers WHERE exam_id = ?', [exam.id]),
  ]);
  const mocks = await queryAll(exam.id, stage);
  const tests = mockTestCount(subjects);
  const perTest = subjects.reduce((a, s) => a + Number(s.questions_per_test), 0);
  const totalQ = subjects.reduce((a, s) => a + Number(s.question_count), 0);
  const on = !!exam.has_pre_mains;

  return (
    <>
      <div className="crumbs"><Link href="/admin/exams">परीक्षाएँ</Link> › {exam.title}</div>
      {sp.saved === 'created' && <div className="alert alert-ok">परीक्षा बन गई — अब नीचे विषय जोड़ें और हर विषय में MCQ डालें।</div>}
      {sp.saved && sp.saved !== 'created' && <div className="alert alert-ok">सेव हो गया</div>}
      {sp.error === 'has_sales' && <div className="alert alert-err">इस परीक्षा के पेड छात्र हैं, इसलिए हटाई नहीं जा सकती। इसे ड्राफ़्ट कर दें।</div>}
      {sp.error === 'subject' && <div className="alert alert-err">विषय का नाम डालें</div>}

      <div className="card row" style={{ gap: 20 }}>
        <Img src={exam.image} label={exam.title} className="thumb-lg" />
        <div style={{ flex: '1 1 300px' }} className="stack">
          <span className="small" style={{ fontWeight: 600, color: '#2F8F46' }}>{exam.category_name ?? 'बिना श्रेणी'}</span>
          <h1 style={{ fontSize: 23, fontWeight: 700 }}>{exam.title}</h1>
          <span className="row" style={{ gap: 8 }}>
            <span className={`badge ${exam.is_published ? 'badge-solid' : ''}`}>{exam.is_published ? 'प्रकाशित' : 'ड्राफ़्ट'}</span>
            <span className="badge">{Number(exam.price) > 0 ? rupee(exam.price) : 'मुफ़्त'}{exam.mrp ? <s style={{ marginLeft: 6, color: '#5E6A62' }}>{rupee(exam.mrp)}</s> : null}</span>
            <span className="badge">पहले {exam.free_tests} टेस्ट मुफ़्त</span>
          </span>
        </div>
        <div className="row"><a className="btn" href="#edit"><Icon d={I.edit} />बदलें</a><a className="btn" href={`/exams/${exam.slug || exam.id}`} target="_blank" rel="noreferrer"><Icon d={I.eye} />वेबसाइट पर देखें</a></div>
      </div>

      <div className="card stack" style={{ border: on ? '1.5px solid #9FD8AC' : undefined }}>
        <div className="row" style={{ gap: 16 }}>
          <span style={{ width: 46, height: 46, borderRadius: 14, background: '#FFF4E0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d="M4 6h7v12H4zM13 6h7v12h-7z" color="#9A5B00" size={22} /></span>
          <div style={{ flex: '1 1 300px' }}>
            <b style={{ fontSize: 16 }}>प्रारंभिक + मुख्य परीक्षा (Pre / Mains)</b>
            <div className="muted small">{on ? 'चालू है — ऐप और वेबसाइट में ऊपर "प्रारंभिक" और "मुख्य" टैब दिखेंगे, दोनों के विषय और MCQ अलग-अलग।' : 'बंद है — इस परीक्षा का एक ही सिलेबस रहेगा। जिस परीक्षा में Pre/Mains हो, वहाँ चालू करें।'}</div>
          </div>
          <form action={togglePreMains} className="inline-form">
            <input type="hidden" name="id" value={exam.id} />
            <ConfirmButton className={on ? 'btn btn-danger' : 'btn btn-primary'} message={on ? 'Pre/Mains बंद करें? प्रारंभिक वाले विषय एक ही सिलेबस बन जाएँगे और मुख्य वाले छिप जाएँगे।' : 'Pre/Mains चालू करें? अभी के सभी विषय "प्रारंभिक" में चले जाएँगे।'}>{on ? 'बंद करें' : 'चालू करें'}</ConfirmButton>
          </form>
        </div>
        {on && (
          <div className="seg" style={{ alignSelf: 'flex-start' }}>
            {(['pre', 'mains'] as const).map((s) => <Link key={s} href={`/admin/exams/${exam.id}?stage=${s}`} className={stage === s ? 'on' : undefined}>{STAGE_LABEL[s]}</Link>)}
          </div>
        )}
      </div>

      <div className="tabs">
        <a className="on" href="#subjects">सिलेबस विश्लेषण (विषय)</a>
        <a href="#mocks">मॉक टेस्ट · {mocks.length}</a>
        <Link href={`/admin/pyq?exam=${exam.id}`}>पिछले वर्ष के प्रश्न (PYQ) · {pyqCount?.n ?? 0}</Link>
        <a href="#settings">टेस्ट सेटिंग</a>
        <a href="#edit">परीक्षा की जानकारी</a>
      </div>

      <div className="cols" id="subjects">
        <div className="card stack col-main">
          <div className="card-head" style={{ margin: 0 }}>
            <div><h2 style={{ margin: 0 }}>विषय — {on ? STAGE_LABEL[stage] : 'पूरा सिलेबस'}</h2><span className="muted small">हर विषय पर क्लिक करके उसके MCQ जोड़ें</span></div>
            <span className="badge badge-green">{tests} मॉक टेस्ट तैयार · हर टेस्ट में {perTest} प्रश्न · कुल {totalQ} MCQ</span>
          </div>
          {subjects.length === 0 && <div className="empty">अभी कोई विषय नहीं — नीचे से जोड़ें (जैसे सामान्य बुद्धि, सामान्य जागरूकता, मात्रात्मक योग्यता)</div>}
          {subjects.map((s, i) => {
            const per = Number(s.questions_per_test), cnt = Number(s.question_count);
            const rem = cnt % per;
            return (
              <div key={s.id} className="row" style={{ border: '1px solid #E3E8E4', borderRadius: 16, padding: '12px 14px', gap: 14 }}>
                <span style={{ width: 40, height: 40, borderRadius: 12, background: SOFT[i % 5], color: FG[i % 5], fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                <div style={{ flex: '1 1 220px', minWidth: 0 }} className="stack">
                  <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><Link href={`/admin/subjects/${s.id}`} style={{ fontSize: 14.5, fontWeight: 600, color: '#16201A' }}>{s.name_hi ?? s.name}{s.name_en && <span className="muted small" style={{ fontWeight: 400 }}> · {s.name_en}</span>}</Link><span className="muted small">{cnt} MCQ · हर टेस्ट में {per}</span></div>
                  <div className="bar"><span style={{ width: `${cnt === 0 ? 0 : rem === 0 ? 100 : (rem / per) * 100}%`, background: rem === 0 && cnt > 0 ? '#45B058' : '#F5A524' }} /></div>
                  <span className="muted" style={{ fontSize: 11.5 }}>{Math.floor(cnt / per)} पूरे सेट{rem ? ` · अगले सेट के लिए ${per - rem} और चाहिए` : ''}</span>
                </div>
                <Link href={`/admin/subjects/${s.id}#editor`} className="btn btn-primary btn-sm"><Icon d={I.plus} color="#fff" size={15} />MCQ जोड़ें</Link>
                <Link href={`/admin/subjects/${s.id}`} className="icon-btn" aria-label="विषय खोलें"><Icon d={I.edit} size={16} /></Link>
                <form action={deleteSubject} className="inline-form"><input type="hidden" name="id" value={s.id} /><ConfirmButton className="icon-btn" message="यह विषय और इसके सभी MCQ हटाएँ?"><Icon d={I.trash} size={16} color="#B42318" /></ConfirmButton></form>
              </div>
            );
          })}
          <form action={createSubject} className="row" style={{ border: '1.5px dashed #9FD8AC', background: '#F4FAF5', borderRadius: 16, padding: 12 }}>
            <input type="hidden" name="exam_id" value={exam.id} /><input type="hidden" name="stage" value={stage} />
            <input className="input" style={{ flex: '1 1 220px', width: 'auto' }} name="name" required placeholder="हिंदी नाम, जैसे: सामान्य बुद्धि एवं तर्कशक्ति" aria-label="नया विषय — हिंदी" />
            <input className="input" style={{ flex: '1 1 220px', width: 'auto' }} name="name_en" placeholder="English name, e.g. General Intelligence & Reasoning" aria-label="New subject — English" />
            <input className="input" style={{ flex: '0 1 190px', width: 'auto' }} type="number" min="1" name="questions_per_test" defaultValue={25} aria-label="हर टेस्ट में प्रश्न" title="हर टेस्ट में इस विषय के कितने प्रश्न" />
            <button className="btn btn-primary" type="submit"><Icon d={I.plus} color="#fff" />विषय जोड़ें</button>
          </form>
          <span className="muted small">ऊपर &quot;मॉक टेस्ट&quot; टैब में टेस्ट हाथ से बनाएँ। अगर वहाँ कोई टेस्ट नहीं है तो ये अपने-आप कटते हैं: टेस्ट 1 = हर विषय के पहले N प्रश्न, टेस्ट 2 = अगले N प्रश्न… (N = &quot;हर टेस्ट में&quot; वाली संख्या)।</span>
        </div>
        <form action={saveStageSettings} id="settings" className="card stack col-side">
          <h2 style={{ margin: 0 }}>टेस्ट सेटिंग — {on ? STAGE_LABEL[stage] : 'पूरा सिलेबस'}</h2>
          <input type="hidden" name="exam_id" value={exam.id} /><input type="hidden" name="stage" value={stage} />
          <label className="field">समय (मिनट)<input type="number" min="1" name="duration_minutes" defaultValue={settings.duration_minutes} /></label>
          <div className="grid-2">
            <label className="field">सही उत्तर (+)<input type="number" step="0.01" name="default_marks" defaultValue={settings.default_marks} /></label>
            <label className="field">गलत उत्तर (−)<input type="number" step="0.01" name="default_negative" defaultValue={settings.default_negative} /></label>
          </div>
          <span className="muted small">यह डिफ़ॉल्ट मार्किंग है — हर प्रश्न में अलग मार्किंग भी सेट कर सकते हैं।</span>
          <button className="btn" type="submit">सेटिंग सेव करें</button>
        </form>
      </div>

      <div className="card stack" id="mocks">
        <div className="card-head" style={{ margin: 0 }}>
          <div><h2 style={{ margin: 0 }}>मॉक टेस्ट — {on ? STAGE_LABEL[stage] : 'पूरा सिलेबस'}</h2>
            <span className="muted small">हर मॉक टेस्ट अलग बनाएँ और उसमें जितने चाहें उतने प्रश्न डालें (फ़ॉर्म से या JSON से)।</span></div>
          <span className="badge">{mocks.length} टेस्ट</span>
        </div>
        {mocks.length === 0 && <div className="empty">अभी कोई मॉक टेस्ट नहीं — नीचे से पहला बनाएँ (जैसे &quot;मॉक टेस्ट 1&quot;)। जब तक यहाँ कोई टेस्ट नहीं बनता, ऐप में विषयों के प्रश्नों से अपने-आप टेस्ट कटते हैं।</div>}
        {mocks.map((m, i) => (
          <div key={m.id} className="row" style={{ border: '1px solid #E3E8E4', borderRadius: 16, padding: '12px 14px', gap: 14 }}>
            <span style={{ width: 40, height: 40, borderRadius: 12, background: SOFT[i % 5], color: FG[i % 5], fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
            <div style={{ flex: '1 1 220px', minWidth: 0 }} className="stack">
              <Link href={`/admin/mocks/${m.id}`} style={{ fontSize: 14.5, fontWeight: 600, color: '#16201A' }}>{m.title}{m.title_en && <span className="muted small" style={{ fontWeight: 400 }}> · {m.title_en}</span>}</Link>
              <span className="muted small">{m.qn} प्रश्न · {m.duration_minutes} मिनट{m.is_free ? ' · मुफ़्त' : ''}{!m.is_published ? ' · ड्राफ़्ट' : ''}{Number(m.qn) === 0 ? ' · प्रश्न नहीं — यूज़र को नहीं दिखेगा' : ''}</span>
            </div>
            <Link href={`/admin/mocks/${m.id}#editor`} className="btn btn-primary btn-sm"><Icon d={I.plus} color="#fff" size={15} />प्रश्न जोड़ें</Link>
            <Link href={`/admin/mocks/${m.id}`} className="icon-btn" aria-label="टेस्ट खोलें"><Icon d={I.edit} size={16} /></Link>
          </div>
        ))}
        <form action={createMock} className="row" style={{ border: '1.5px dashed #9FD8AC', background: '#F4FAF5', borderRadius: 16, padding: 12 }}>
          <input type="hidden" name="exam_id" value={exam.id} /><input type="hidden" name="stage" value={stage} />
          <input className="input" style={{ flex: '1 1 200px', width: 'auto' }} name="title" required defaultValue={`मॉक टेस्ट ${mocks.length + 1}`} aria-label="टेस्ट का नाम — हिंदी" />
          <input className="input" style={{ flex: '1 1 200px', width: 'auto' }} name="title_en" defaultValue={`Mock Test ${mocks.length + 1}`} aria-label="Test name — English" />
          <input className="input" style={{ flex: '0 1 130px', width: 'auto' }} type="number" min="1" name="duration_minutes" defaultValue={settings.duration_minutes} aria-label="समय (मिनट)" title="समय (मिनट)" />
          <label className="check small"><input type="checkbox" name="is_free" /> मुफ़्त</label>
          <button className="btn btn-primary" type="submit"><Icon d={I.plus} color="#fff" />मॉक टेस्ट बनाएँ</button>
        </form>
      </div>

      <div className="card" id="edit">
        <div className="card-head">
          <h2 style={{ margin: 0 }}>परीक्षा की जानकारी</h2>
          <form action={deleteExam} className="inline-form"><input type="hidden" name="id" value={exam.id} /><ConfirmButton message="यह परीक्षा उसके सभी विषय, MCQ और PYQ के साथ हटाएँ? यह वापस नहीं होगा।">परीक्षा हटाएँ</ConfirmButton></form>
        </div>
        <ExamForm action={updateExam} exam={exam} categories={cats} submit="परीक्षा सेव करें" />
      </div>
    </>
  );
}

// hand-built mock tests of this stage, with question counts (drafts included so the admin can see them)
async function queryAll(examId: number, stage: string) {
  return query<Row>(
    `SELECT m.*, (SELECT COUNT(*) FROM questions q WHERE q.mock_id = m.id) AS qn FROM mock_tests m WHERE m.exam_id = ? AND m.stage = ? ORDER BY m.sort_order ASC, m.id ASC`,
    [examId, stage],
  );
}
