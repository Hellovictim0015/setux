/* eslint-disable @next/next/no-img-element */
import type { Row } from '@/lib/db';
import Icon, { I } from './Icon';
import ConfirmButton from './ConfirmButton';
import RichEditor from './RichEditor';
import LangSwitch from './LangSwitch';
import { stripHtml } from '@/lib/rich';
import { createQuestion, deleteQuestion, importQuestionsJson, updateQuestion } from '@/app/admin/actions';

type Owner = { subject_id?: number; paper_id?: number; mock_id?: number };

function OwnerFields({ owner }: { owner: Owner }) {
  return (
    <>
      {owner.subject_id && <input type="hidden" name="subject_id" value={owner.subject_id} />}
      {owner.paper_id && <input type="hidden" name="paper_id" value={owner.paper_id} />}
      {owner.mock_id && <input type="hidden" name="mock_id" value={owner.mock_id} />}
    </>
  );
}

function ImageInput({ name, current, label, compact = false }: { name: string; current?: string | null; label: string; compact?: boolean }) {
  return (
    <div className="row" style={{ gap: 10, alignItems: 'stretch' }}>
      {current && (
        <span style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center' }}>
          <img src={current} alt={label} style={{ width: compact ? 64 : 180, height: compact ? 48 : 120, objectFit: 'contain', border: '1px solid #E3E8E4', borderRadius: 12, background: '#fff' }} />
          <label className="check small"><input type="checkbox" name={`remove_${name}`} /> हटाएँ</label>
        </span>
      )}
      <label className="dropzone" style={compact ? { padding: 8, minHeight: 48, flexDirection: 'row', borderWidth: 1.5 } : { flex: '1 1 200px', minHeight: 120 }}>
        <Icon d={I.img} color="#45B058" size={compact ? 16 : 22} />
        {!compact && <span>{label}</span>}
        <input type="file" name={name} accept="image/*" aria-label={label} />
      </label>
    </div>
  );
}

/** Add / edit form for one MCQ: question + 4 options, each with optional image, correct answer, own marking. */
export function QuestionForm({ owner, q, defaults, nextNo }: { owner: Owner; q?: Row | null; defaults: { marks: number; negative: number }; nextNo?: number }) {
  const v = q ?? {};
  return (
    <form action={q ? updateQuestion : createQuestion} className="card stack" id="editor" style={{ gap: 18 }} data-lang="hi" data-single={v.single_lang ? '1' : '0'}>
      {q ? <input type="hidden" name="id" value={q.id} /> : <OwnerFields owner={owner} />}
      <div className="card-head" style={{ margin: 0 }}>
        <h2 style={{ margin: 0 }}>{q ? 'प्रश्न बदलें' : `प्रश्न ${nextNo ?? ''}`}</h2>
        <span className="muted small">इमेज वाला प्रश्न (फ़िगर) भी डाल सकते हैं</span>
      </div>
      <LangSwitch defaultSingle={!!v.single_lang} />
      <div className="field l-hi"><span>प्रश्न <span className="muted small">— हिंदी</span></span>
        <RichEditor name="question" defaultValue={v.question ?? ''} placeholder="प्रश्न लिखें… (बोल्ड, हेडिंग, फ़ॉर्मूला ऊपर के बटन से)" />
      </div>
      <div className="field l-en"><span>Question <span className="muted small">— English</span></span>
        <RichEditor name="question_en" defaultValue={v.question_en ?? ''} placeholder="Write the question in English…" />
      </div>
      <ImageInput name="question_image" current={v.question_image} label="प्रश्न में इमेज / फ़िगर जोड़ें" />

      <div className="stack" style={{ gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>विकल्प <span className="muted" style={{ fontWeight: 400 }}>— सही उत्तर चुनें, हर विकल्प में टेक्स्ट या इमेज या दोनों</span></span>
        {(['A', 'B', 'C', 'D'] as const).map((k) => {
          const lk = k.toLowerCase();
          return (
            <div key={k} className="row" style={{ border: '1px solid #E3E8E4', borderRadius: 16, padding: '10px 12px', gap: 12 }}>
              <label className="check" title="सही उत्तर"><input type="radio" name="correct_option" value={k} defaultChecked={(v.correct_option ?? 'A') === k} required /></label>
              <span style={{ width: 32, height: 32, borderRadius: '50%', background: '#F4F7F5', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{k}</span>
              <input className="input l-hi" style={{ flex: '1 1 220px', width: 'auto' }} name={`option_${lk}`} defaultValue={v[`option_${lk}`] ?? ''} placeholder={`विकल्प ${k} का टेक्स्ट (हिंदी) — फ़ॉर्मूला: $x^2$`} aria-label={`विकल्प ${k}`} />
              <input className="input l-en" style={{ flex: '1 1 220px', width: 'auto' }} name={`option_${lk}_en`} defaultValue={v[`option_${lk}_en`] ?? ''} placeholder={`Option ${k} text (English) — formula: $x^2$`} aria-label={`Option ${k} English`} />
              <ImageInput name={`option_${lk}_image`} current={v[`option_${lk}_image`]} label={`विकल्प ${k} की इमेज`} compact />
            </div>
          );
        })}
      </div>

      <div className="stack" style={{ gap: 10, background: '#FFF9EE', border: '1px solid #F7D9A3', borderRadius: 16, padding: 14 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>इस प्रश्न की मार्किंग <span className="muted" style={{ fontWeight: 400 }}>— हर प्रश्न की अपनी नेगेटिव मार्किंग</span></span>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field" style={{ flex: '1 1 150px' }}>सही उत्तर पर अंक (+)<input type="number" step="0.01" min="0" name="marks" defaultValue={v.marks ?? defaults.marks} /></label>
          <label className="field" style={{ flex: '1 1 150px' }}>नेगेटिव मार्किंग (−)<input type="number" step="0.01" min="0" name="negative_marks" defaultValue={v.negative_marks ?? defaults.negative} /></label>
          <label className="check small" style={{ flex: '1 1 220px', minHeight: 44 }}><input type="checkbox" name="use_default_marks" /> टेस्ट की डिफ़ॉल्ट मार्किंग (+{defaults.marks} / −{defaults.negative})</label>
        </div>
      </div>

      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: '2 1 300px', display: 'grid', gap: 6 }}>
          <div className="field l-hi"><span>व्याख्या (वैकल्पिक) <span className="muted small">— हिंदी</span></span><RichEditor name="explanation" defaultValue={v.explanation ?? ''} placeholder="व्याख्या लिखें…" minHeight={70} /></div>
          <div className="field l-en"><span>Explanation (optional) <span className="muted small">— English</span></span><RichEditor name="explanation_en" defaultValue={v.explanation_en ?? ''} placeholder="Write the explanation in English…" minHeight={70} /></div>
        </div>
        <div style={{ flex: '1 1 220px' }}><span style={{ fontSize: 13, fontWeight: 600 }}>व्याख्या में इमेज</span><div style={{ marginTop: 6 }}><ImageInput name="explanation_image" current={v.explanation_image} label="व्याख्या की इमेज" /></div></div>
      </div>
      <div className="row">
        <label className="field" style={{ flex: '1 1 180px' }}>कठिनाई
          <select name="difficulty" defaultValue={v.difficulty ?? 'medium'}><option value="easy">आसान</option><option value="medium">मध्यम</option><option value="hard">कठिन</option></select>
        </label>
        <label className="field" style={{ flex: '1 1 180px' }}>टॉपिक / टैग (वैकल्पिक)<input name="topic" defaultValue={v.topic ?? ''} placeholder="जैसे: आकृति गिनती" /></label>
        {q && <label className="field" style={{ flex: '0 1 120px' }}>क्रम<input type="number" name="sort_order" defaultValue={v.sort_order} /></label>}
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', borderTop: '1px solid #E3E8E4', paddingTop: 16 }}>
        {q ? (
          <button className="btn btn-primary" type="submit">सेव करें</button>
        ) : (
          <>
            <button className="btn" type="submit">सेव करें</button>
            <button className="btn btn-primary" type="submit" name="next" value="1">सेव करें और अगला प्रश्न <Icon d={I.arrow} color="#fff" /></button>
          </>
        )}
      </div>
    </form>
  );
}

export function JsonImportCard({ owner, target, result }: { owner: Owner; target: string; result?: { imported?: string; errors?: string; err_count?: string; error?: string } }) {
  const err = result?.error;
  return (
    <div id="json" className="card stack" style={{ gap: 16, border: '1.5px solid #9FD8AC' }}>
      <div className="row" style={{ gap: 12 }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: '#E7F6EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={I.json} color="#2F8F46" size={22} /></span>
        <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>JSON से एक साथ प्रश्न अपलोड करें</span>
          <span className="muted small">डेमो फ़ाइल डाउनलोड करें, उसी फ़ॉर्मेट में प्रश्न भरें और अपलोड करें — हर प्रश्न की अपनी मार्किंग भी</span>
        </span>
      </div>
      {result?.imported && <div className="alert alert-ok">{result.imported} प्रश्न जोड़े गए{Number(result.err_count) > 0 ? ` · ${result.err_count} में गलती रही` : ''}</div>}
      {result?.errors && <div className="alert alert-err">{result.errors}</div>}
      {err === 'json' && <div className="alert alert-err">कृपया .json फ़ाइल चुनें</div>}
      {err === 'json_parse' && <div className="alert alert-err">फ़ाइल सही JSON नहीं है — डेमो फ़ाइल जैसा फ़ॉर्मेट रखें</div>}
      {err === 'json_empty' && <div className="alert alert-err">फ़ाइल में कोई प्रश्न नहीं मिला</div>}
      {err === 'json_size' && <div className="alert alert-err">फ़ाइल 5 MB से छोटी होनी चाहिए</div>}
      <div className="cols" style={{ gap: 18 }}>
        <div className="stack" style={{ flex: '1 1 360px', gap: 12 }}>
          <div className="row" style={{ border: '1px solid #E3E8E4', borderRadius: 16, padding: '12px 14px', gap: 12 }}>
            <span className="badge badge-solid" style={{ width: 30, height: 30, justifyContent: 'center', padding: 0 }}>1</span>
            <span style={{ flex: '1 1 160px' }}><b style={{ fontSize: 14 }}>डेमो JSON डाउनलोड करें</b><div className="muted small">इसी फ़ॉर्मेट में प्रश्न भरें</div></span>
            <a href="/demo-questions.json" download className="btn btn-outline btn-sm"><Icon d={I.download} color="#45B058" size={16} />demo-questions.json</a>
          </div>
          <form action={importQuestionsJson} className="stack" style={{ border: '1px solid #E3E8E4', borderRadius: 16, padding: '12px 14px', gap: 12 }}>
            <OwnerFields owner={owner} />
            <div className="row" style={{ gap: 12 }}>
              <span className="badge badge-solid" style={{ width: 30, height: 30, justifyContent: 'center', padding: 0 }}>2</span>
              <b style={{ fontSize: 14 }}>भरी हुई JSON फ़ाइल अपलोड करें</b>
            </div>
            <label className="dropzone" style={{ minHeight: 100 }}>
              <Icon d={I.upload} color="#45B058" size={24} />
              <span>.json फ़ाइल चुनें · {target}</span>
              <input type="file" name="file" accept=".json,application/json" required />
            </label>
            <label className="check small"><input type="checkbox" name="replace" /> पहले के सभी प्रश्न हटाकर नए डालें</label>
            <button className="btn btn-primary" type="submit"><Icon d={I.check} color="#fff" />जाँचें और जोड़ें</button>
          </form>
        </div>
        <div className="stack" style={{ flex: '1 1 360px', gap: 10, minWidth: 0 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600 }}>फ़ॉर्मेट (एक प्रश्न का उदाहरण)</span>
          <pre className="code">{`[
  {
    "question": "नीचे दी गई आकृति में कितने त्रिभुज हैं?",
    "question_image": "https://your-site.com/img/q19.png",
    "options": [
      { "text": "6", "image": null },
      { "text": "8", "image": null },
      { "text": "", "image": "https://your-site.com/img/q19-c.png" },
      { "text": "12", "image": null }
    ],
    "correct": "B",
    "marks": 2,
    "negative_marks": 0.5,
    "explanation": "कुल 8 त्रिभुज बनते हैं।",
    "question_en": "How many triangles are in the figure below?",
    "options_en": ["6", "8", "", "12"],
    "explanation_en": "There are 8 triangles in total.",
    "single_language": false,
    "explanation_image": null,
    "difficulty": "medium"
  }
]`}</pre>
          <div className="stack" style={{ gap: 6, fontSize: 12.5 }}>
            {[
              ['question', 'प्रश्न का टेक्स्ट'], ['question_image', 'प्रश्न की इमेज (URL) — नहीं तो null'], ['options', 'ठीक 4 विकल्प, हर एक में text और/या image'],
              ['correct', 'सही उत्तर: A, B, C या D'], ['marks', 'सही उत्तर पर अंक (न दें तो डिफ़ॉल्ट)'], ['negative_marks', 'गलत उत्तर पर कटने वाले अंक (0 = नेगेटिव नहीं)'], ['explanation', 'व्याख्या (वैकल्पिक)'], ['question_en / options_en / explanation_en', 'English वेरिएंट — ज़रूरी है (options_en में 4 टेक्स्ट); व्याख्या हो तो दोनों भाषा में'], ['single_language', 'true = सिर्फ़ एक भाषा (यूनिवर्सल, जैसे हिंदी विषय) — तब English नहीं चाहिए'], ['फ़ॉर्मूला / बोल्ड', 'टेक्स्ट में $x^2$ लिखें; HTML टैग <b>, <h2>, <ul> भी चलते हैं'],
            ].map(([k, d]) => <span key={k} className="row" style={{ gap: 10, alignItems: 'flex-start' }}><code>{k}</code><span className="muted">{d}</span></span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function QuestionList({ questions, target, title }: { questions: Row[]; target?: number; title: string }) {
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div className="card-head" style={{ margin: 0 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <span className="badge badge-yellow">{questions.length}{target ? ` प्रश्न · ${Math.floor(questions.length / target)} पूरे टेस्ट` : ' प्रश्न'}</span>
      </div>
      {target ? <div className="bar"><span style={{ width: `${Math.min(100, ((questions.length % target) / target) * 100 || (questions.length ? 100 : 0))}%` }} /></div> : null}
      {questions.length === 0 && <div className="empty">अभी कोई प्रश्न नहीं — ऊपर फ़ॉर्म या JSON से जोड़ें</div>}
      {questions.map((q, i) => {
        const hasImg = q.question_image || q.option_a_image || q.option_b_image || q.option_c_image || q.option_d_image;
        return (
          <div key={q.id} className="row" style={{ gap: 10, alignItems: 'flex-start', borderBottom: '1px solid #F0F3F1', padding: '10px 0' }}>
            <span style={{ width: 30, height: 28, borderRadius: 8, background: '#F4F7F5', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 13, lineHeight: 1.45 }}>{(stripHtml(q.question) || '(सिर्फ़ इमेज)').slice(0, 160)}</span>
              <span className="row" style={{ gap: 6 }}>
                <span className="badge badge-green">उत्तर {q.correct_option}</span>
                <span className="badge">+{Number(q.marks)} / −{Number(q.negative_marks)}</span>
                {hasImg && <span className="badge badge-blue">इमेज</span>}
                {q.single_lang ? <span className="badge">एक भाषा</span> : q.question_en ? <span className="badge badge-green">हिंदी + EN</span> : <span className="badge">सिर्फ़ हिंदी</span>}
                {target && <span className="badge">टेस्ट {Math.floor(i / target) + 1}</span>}
              </span>
            </span>
            <a className="icon-btn" href={`/admin/questions/${q.id}`} aria-label="बदलें"><Icon d={I.edit} size={16} /></a>
            <form action={deleteQuestion} className="inline-form">
              <input type="hidden" name="id" value={q.id} />
              <ConfirmButton message="यह प्रश्न हटाएँ?" className="icon-btn"><Icon d={I.trash} size={16} color="#B42318" /></ConfirmButton>
            </form>
          </div>
        );
      })}
    </div>
  );
}
