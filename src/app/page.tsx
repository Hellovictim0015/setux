import Link from 'next/link';
import { query, Row } from '@/lib/db';
import { EXAM_CARD_SELECT } from '@/lib/exam';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { ExamCard, SiteFooter, SiteNav } from '@/components/Site';
import Icon, { I } from '@/components/Icon';
import JsonLd from '@/components/JsonLd';
import { siteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const FEATURES = [
  { t: 'हर टेस्ट में पूरे MCQ', d: 'असली परीक्षा जैसा पैटर्न, टाइमर और नेगेटिव मार्किंग के साथ।', icon: 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5', soft: '#E7F6EB', fg: '#2F8F46' },
  { t: 'विषयवार सिलेबस', d: 'हर टेस्ट में दिखेगा किस विषय से कितने प्रश्न आ रहे हैं।', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2', soft: '#FFF4E0', fg: '#9A5B00' },
  { t: 'पिछले वर्षों के प्रश्न', d: 'साल और शिफ़्ट के हिसाब से असली प्रश्न पत्रों पर प्रैक्टिस।', icon: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5', soft: '#FDECEE', fg: '#B42318' },
  { t: 'उत्तर व व्याख्या', d: 'तुरंत परिणाम, विषयवार प्रदर्शन और हर प्रश्न की व्याख्या।', icon: 'M20 6 9 17l-5-5', soft: '#E8F1FB', fg: '#1F5FA8' },
];
const STEPS = [
  ['परीक्षा चुनें', 'श्रेणी से अपनी परीक्षा की टेस्ट सीरीज़ चुनें और सिलेबस देखें।'],
  ['सुरक्षित भुगतान', 'UPI, कार्ड या नेट बैंकिंग से Razorpay के ज़रिए भुगतान — टेस्ट तुरंत अनलॉक।'],
  ['टेस्ट दें, सुधार करें', 'मॉक टेस्ट दें, परिणाम और व्याख्या देखें, फिर दोबारा अभ्यास करें।'],
];

async function load() {
  try {
    const [cats, exams, pyq] = await Promise.all([
      query<Row>(`SELECT c.id, c.name, c.slug, c.image, c.color, (SELECT COUNT(*) FROM exams e WHERE e.category_id = c.id AND e.is_published = 1) AS n
                  FROM categories c WHERE c.is_active = 1 AND c.show_on_home = 1 ORDER BY c.home_order, c.id`),
      query<Row>(`${EXAM_CARD_SELECT} WHERE e.is_published = 1 ORDER BY e.show_on_home DESC, e.home_order ASC, e.is_featured DESC, e.id DESC LIMIT 8`),
      query<Row>(`SELECT p.id, p.year, p.shift, p.exam_id, e.slug AS exam_slug, e.title AS exam_title FROM pyq_papers p JOIN exams e ON e.id = p.exam_id
                  WHERE p.is_published = 1 AND e.is_published = 1 ORDER BY p.year DESC, p.id DESC LIMIT 4`),
    ]);
    return { cats, exams, pyq };
  } catch (e) {
    console.error(e);
    return { cats: [] as Row[], exams: [] as Row[], pyq: [] as Row[] };
  }
}

export default async function Home() {
  const [s, user, d] = await Promise.all([getSettings(), getWebUser(), load()]);
  const play = s.play_store_url || '#';
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Organization', name: s.app_name || 'SetuX', url: siteUrl(), logo: `${siteUrl()}/logo.svg`, email: s.support_email || undefined, telephone: s.support_phone || undefined },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: s.app_name || 'SetuX', url: siteUrl(), inLanguage: 'hi',
      potentialAction: { '@type': 'SearchAction', target: `${siteUrl()}/exams?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
  ];
  return (
    <>
      <JsonLd data={ld} />
      <section className="site-hero big">
        <span className="blob" style={{ top: -160, right: -120, width: 480, height: 480, background: 'rgba(255,255,255,0.10)' }} />
        <span className="blob" style={{ bottom: -180, left: -120, width: 380, height: 380, background: 'rgba(255,255,255,0.07)' }} />
        <SiteNav s={s} loggedIn={!!user} />
        <div className="wrap hero-grid">
          <div style={{ flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <span className="pill" style={{ alignSelf: 'flex-start' }}>SSC · रेलवे · बैंकिंग · UPSC · राज्य PSC · पुलिस</span>
            <h1>पढ़ाई पर ध्यान दें,<br /><span style={{ color: '#FFF4C2' }}>सरकारी नौकरी पक्की करें!</span></h1>
            <p style={{ margin: 0, fontSize: 17, lineHeight: 1.7, color: '#F0FAF2', maxWidth: 540 }}>हर सरकारी परीक्षा के लिए मॉक टेस्ट, विषयवार सिलेबस, पिछले वर्षों के प्रश्न पत्र और हर प्रश्न की व्याख्या — सब एक ऐप में।</p>
            <div className="row">
              <a href={play} className="btn btn-lg" style={{ background: '#fff', color: '#2F8F46', border: 'none' }}><Icon d={I.download} color="#2F8F46" />Play Store से डाउनलोड करें</a>
              <Link href="/exams" className="btn btn-lg" style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,0.6)' }}>टेस्ट सीरीज़ देखें</Link>
            </div>
          </div>
          <div style={{ flex: '1 1 380px', display: 'flex', justifyContent: 'center' }}>
            <div className="hero-card" aria-label="नमूना प्रश्न">
              <div className="row" style={{ justifyContent: 'space-between' }}><span className="badge badge-green">मात्रात्मक योग्यता</span><span className="badge badge-yellow">42:15</span></div>
              <span className="muted small">प्रश्न 12 / 100</span>
              <span style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.6 }}>एक वस्तु ₹800 में खरीदकर ₹920 में बेची गई। लाभ प्रतिशत ज्ञात कीजिए।</span>
              <span className="opt"><b>A</b>12%</span><span className="opt on"><b>B</b>15%</span><span className="opt"><b>C</b>18%</span><span className="opt"><b>D</b>20%</span>
              <span className="btn btn-primary">सहेजें और अगला →</span>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap" style={{ marginTop: -60, position: 'relative' }}>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div key={f.t} className="feature"><span className="ic" style={{ background: f.soft }}><Icon d={f.icon} color={f.fg} size={24} /></span><h3>{f.t}</h3><p>{f.d}</p></div>
          ))}
        </div>

        {d.cats.length > 0 && (
          <section className="section">
            <div className="section-head"><div><h2>परीक्षा श्रेणियाँ</h2><p>अपनी परीक्षा चुनें और आज से तैयारी शुरू करें</p></div></div>
            <div className="cat-grid">
              {d.cats.map((c) => (
                <Link key={c.id} href={`/exams?category=${c.slug || c.id}`} className="cat-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="ic" style={{ background: c.color || '#45B058' }}>{c.image ? <img src={c.image} alt="" /> : c.name.slice(0, 2)}</span>
                  <b>{c.name}</b><span className="muted small">{c.n} टेस्ट सीरीज़</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {d.exams.length > 0 && (
          <section className="section">
            <div className="section-head"><div><h2>नवीनतम परीक्षाएँ</h2><p>खरीदें और तुरंत टेस्ट शुरू करें</p></div><Link href="/exams" style={{ fontWeight: 600 }}>सभी परीक्षाएँ देखें →</Link></div>
            <div className="exam-grid">{d.exams.map((e, i) => <ExamCard key={e.id} e={e} i={i} />)}</div>
          </section>
        )}

        {d.pyq.length > 0 && (
          <section className="section">
            <div className="web-card cols" style={{ padding: 36, gap: 32, alignItems: 'center' }}>
              <div className="stack" style={{ flex: '1 1 320px' }}>
                <span className="badge badge-yellow" style={{ alignSelf: 'flex-start' }}>PYQ</span>
                <h2 style={{ fontSize: 30, fontWeight: 800 }}>पिछले वर्षों के असली प्रश्न पत्रों पर प्रैक्टिस करें</h2>
                <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>साल और शिफ़्ट के हिसाब से पूरे प्रश्न पत्र, उत्तर और व्याख्या के साथ।</p>
              </div>
              <div style={{ flex: '2 1 480px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
                {d.pyq.map((p) => (
                  <Link key={p.id} href={`/exams/${p.exam_slug || p.exam_id}#pyq`} className="stack" style={{ border: '1px solid #E3E8E4', borderRadius: 18, padding: 16, background: '#F7FBF8', gap: 6, color: '#16201A' }}>
                    <span className="muted small" style={{ fontWeight: 600 }}>{p.exam_title}</span>
                    <span style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>{p.year}</span>
                    <span className="muted small">{p.shift ?? ''}</span>
                    <span className="small" style={{ fontWeight: 700, color: '#2F8F46' }}>प्रैक्टिस करें →</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="section">
          <div className="section-head"><h2>कैसे काम करता है</h2></div>
          <div className="feature-grid">
            {STEPS.map(([t, dd], i) => (
              <div key={t} className="web-card stack" style={{ gap: 10 }}>
                <span style={{ width: 42, height: 42, borderRadius: 13, background: '#45B058', color: '#fff', fontWeight: 800, fontSize: 17, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                <b style={{ fontSize: 17 }}>{t}</b><span className="muted" style={{ fontSize: 14, lineHeight: 1.65 }}>{dd}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="cta-band">
          <span className="blob" style={{ right: -80, top: -120, width: 320, height: 320, background: 'rgba(255,255,255,0.10)' }} />
          <div style={{ position: 'relative' }}><h2>आज ही तैयारी शुरू करें</h2><p style={{ margin: '6px 0 0', color: '#F0FAF2' }}>ऐप डाउनलोड करें और अपना पहला मॉक टेस्ट दें।</p></div>
          <a href={play} className="btn btn-lg" style={{ position: 'relative', background: '#fff', color: '#2F8F46', border: 'none' }}>ऐप डाउनलोड करें</a>
        </div>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
