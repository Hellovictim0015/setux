/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { queryOne, Row } from '@/lib/db';
import { examDetail } from '@/lib/exam';
import { absUrl, clip, siteUrl } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { rupee } from '@/lib/format';
import { PageHero, SiteFooter } from '@/components/Site';
import Icon, { I } from '@/components/Icon';

export const dynamic = 'force-dynamic';

const isNum = (k: string) => /^\d+$/.test(k);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const key = (await params).slug;
  const r = await queryOne<Row>(
    `SELECT e.id, e.title, e.slug, e.short_description, e.description, e.image, e.banner_image, c.name AS cat
     FROM exams e LEFT JOIN categories c ON c.id = e.category_id WHERE e.is_published = 1 AND ${isNum(key) ? 'e.id' : 'e.slug'} = ?`,
    [key],
  );
  if (!r) return { title: 'परीक्षा नहीं मिली', robots: { index: false } };
  const url = `/exams/${r.slug || r.id}`;
  const title = `${r.title} — मॉक टेस्ट सीरीज़, PYQ और सिलेबस`;
  const description = clip(r.short_description || r.description) || `${r.title} के लिए मॉक टेस्ट, विषयवार सिलेबस, पिछले वर्षों के प्रश्न पत्र और व्याख्या — SetuX पर प्रैक्टिस करें।`;
  const img = r.banner_image || r.image;
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: 'website', url, title, description, locale: 'hi_IN', images: img ? [{ url: absUrl(img), alt: r.title }] : undefined },
    twitter: { card: img ? 'summary_large_image' : 'summary', title, description, images: img ? [absUrl(img)] : undefined },
  };
}

export default async function ExamPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ stage?: string }> }) {
  const key = (await params).slug;
  const sp = await searchParams;
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  // old /exams/4 links → permanent redirect to the readable /exams/<slug> URL
  const row = await queryOne<Row>(`SELECT id, slug FROM exams WHERE is_published = 1 AND ${isNum(key) ? 'id' : 'slug'} = ?`, [key]);
  if (row && isNum(key) && row.slug) permanentRedirect(`/exams/${row.slug}${sp.stage ? `?stage=${encodeURIComponent(sp.stage)}` : ''}`);
  const d = row ? await examDetail(Number(row.id), user?.id ?? null, true, 500) : null;
  if (!d) notFound();
  const e = d.exam;
  const st = d.stages.find((x) => x.stage === sp.stage) ?? d.stages[0];
  const totalTests = d.stages.reduce((a, x) => a + x.tests.length, 0);
  const off = e.mrp && Number(e.mrp) > Number(e.price) ? Math.round((1 - Number(e.price) / Number(e.mrp)) * 100) : 0;
  const appLink = s.play_store_url || '#';
  const pageUrl = `${siteUrl()}/exams/${e.slug || e.id}`;
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'Course', name: e.title, description: clip(e.short_description || e.description, 300) || e.title,
      url: pageUrl, image: e.banner_image || e.image ? absUrl(String(e.banner_image || e.image)) : undefined, inLanguage: 'hi',
      provider: { '@type': 'Organization', name: s.app_name || 'SetuX', url: siteUrl() },
      offers: { '@type': 'Offer', price: Number(e.price), priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: pageUrl },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'होम', item: siteUrl() },
        { '@type': 'ListItem', position: 2, name: 'परीक्षाएँ', item: `${siteUrl()}/exams` },
        { '@type': 'ListItem', position: 3, name: e.title, item: pageUrl },
      ],
    },
  ];
  return (
    <>
      <JsonLd data={ld} />
      <PageHero s={s} active="exams" loggedIn={!!user} crumb={<><Link href="/">होम</Link> › <Link href="/exams">परीक्षाएँ</Link>{e.category_name ? ` › ${e.category_name}` : ''}</>} title={e.title} sub={e.short_description || undefined}>
        <div className="row" style={{ marginTop: 4 }}>
          <span className="pill">{totalTests} मॉक टेस्ट</span><span className="pill">{Number(e.question_count)} MCQ</span><span className="pill">{d.pyq.length} PYQ पेपर</span>
          {e.language && <span className="pill">{e.language}</span>}{e.has_pre_mains ? <span className="pill">Pre + Mains</span> : null}
        </div>
      </PageHero>
      <div className="wrap cols" style={{ marginTop: -40, position: 'relative', gap: 24 }}>
        <div className="stack" style={{ flex: '2 1 600px', minWidth: 0, gap: 22 }}>
          <div className="web-card stack">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0 }}>सिलेबस विश्लेषण</h2>
              {d.stages.length > 1 && <span className="seg">{d.stages.map((x) => <Link key={x.stage} href={`/exams/${e.slug || e.id}?stage=${x.stage}`} scroll={false} className={x.stage === st.stage ? 'on' : undefined}>{x.label}</Link>)}</span>}
            </div>
            {st.subjects.length === 0 && <div className="empty">सिलेबस जल्द ही जोड़ा जाएगा</div>}
            {st.subjects.map((sub) => (
              <div key={sub.id} className="row" style={{ padding: '12px 0', borderBottom: '1px solid #F0F3F1', gap: 14 }}>
                <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#E7F6EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={I.check} color="#45B058" size={14} sw={3} /></span>
                <span style={{ flex: 1, fontSize: 15, fontWeight: 500 }}>{sub.name}</span>
                <span className="badge" style={{ fontSize: 13 }}>{sub.questions_per_test} प्रश्न</span>
              </div>
            ))}
            {st.subjects.length > 0 && <div className="row" style={{ justifyContent: 'space-between', fontWeight: 700, color: '#2F8F46' }}><span>कुल प्रश्न (हर टेस्ट में) · {st.duration_minutes} मिनट</span><span>{st.questions_per_test}</span></div>}
          </div>

          <div className="web-card stack">
            <h2 style={{ margin: 0 }}>मॉक टेस्ट{d.stages.length > 1 ? ` — ${st.label}` : ''}</h2>
            {st.tests.length === 0 && <div className="empty">टेस्ट जल्द ही जोड़े जाएँगे</div>}
            {st.tests.map((t) => (
              <div key={t.no} className="row" style={{ border: '1px solid #E3E8E4', borderRadius: 16, padding: '12px 14px', gap: 14 }}>
                <span style={{ width: 42, height: 42, borderRadius: 12, background: t.unlocked ? '#E7F6EB' : '#F4F7F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={t.unlocked ? I.file : I.lock} color={t.unlocked ? '#2F8F46' : '#5E6A62'} size={20} /></span>
                <span style={{ flex: '1 1 200px' }}><b>{t.title}</b><div className="muted small">{t.question_count} प्रश्न · {st.duration_minutes} मिनट{t.best_score != null ? ` · सर्वश्रेष्ठ ${t.best_score}` : ''}</div></span>
                <span className={`badge ${t.is_free ? 'badge-green' : ''}`}>{t.is_free ? 'मुफ़्त' : d.is_enrolled ? 'खुला' : 'खरीदने पर'}</span>
                {t.unlocked ? <a href={appLink} className="btn btn-primary btn-sm">ऐप में टेस्ट दें</a> : <Link href={`/checkout/${e.id}`} className="btn btn-outline btn-sm">अनलॉक करें</Link>}
              </div>
            ))}
          </div>

          {d.pyq.length > 0 && (
            <div className="web-card stack" id="pyq">
              <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>पिछले वर्षों के प्रश्न (PYQ)</h2><Link href={`/pyq?exam=${e.id}`} style={{ fontWeight: 600 }}>सभी देखें →</Link></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12 }}>
                {d.pyq.map((p) => (
                  <div key={p.id} className="stack" style={{ border: '1px solid #E3E8E4', borderRadius: 18, padding: 16, background: '#F7FBF8', gap: 6 }}>
                    <span style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>{p.year}</span>
                    <span className="muted small">{p.shift ?? ''}{p.stage !== 'single' ? ` · ${p.stage_label}` : ''} · {p.question_count} प्रश्न</span>
                    {p.unlocked ? <a href={appLink} className="small" style={{ fontWeight: 700 }}>ऐप में प्रैक्टिस करें →</a> : <Link href={`/checkout/${e.id}`} className="small" style={{ fontWeight: 700 }}>अनलॉक करें →</Link>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="web-card">
            <h2>अक्सर पूछे जाने वाले सवाल</h2>
            <details className="faq" open><summary>खरीदने के बाद टेस्ट कहाँ मिलेंगे?</summary><p>भुगतान होते ही सभी टेस्ट आपके खाते में खुल जाते हैं — ऐप में इसी मोबाइल नंबर से लॉग-इन करके टेस्ट दें।</p></details>
            <details className="faq"><summary>क्या हर प्रश्न की व्याख्या मिलेगी?</summary><p>हाँ, टेस्ट सबमिट करने के बाद हर प्रश्न का सही उत्तर और व्याख्या दिखती है।</p></details>
            <details className="faq"><summary>नेगेटिव मार्किंग कैसे होती है?</summary><p>हर प्रश्न के अपने अंक और नेगेटिव मार्किंग होती है, जो टेस्ट में प्रश्न के साथ दिखती है।</p></details>
            <details className="faq"><summary>भुगतान में पैसा कट गया पर टेस्ट नहीं खुले?</summary><p>अपना Payment ID <Link href="/contact">संपर्क पेज</Link> से भेजें — हम टेस्ट खोल देंगे या पैसा लौटा देंगे।</p></details>
          </div>
          {e.description && <div className="web-card"><h2>परीक्षा के बारे में</h2><p style={{ margin: 0, whiteSpace: 'pre-line', lineHeight: 1.75, color: '#2A332D' }}>{e.description}</p></div>}
        </div>

        <aside style={{ flex: '1 1 320px' }}>
          <div style={{ background: '#fff', border: '1px solid #E3E8E4', borderRadius: 24, overflow: 'hidden', boxShadow: '0 20px 44px rgba(22,32,26,0.10)' }}>
            <div style={{ height: 190, background: '#E7F6EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {e.image ? <img src={e.image} alt={e.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon d={I.img} color="#2F8F46" size={34} />}
            </div>
            <div className="stack" style={{ padding: 20 }}>
              <div className="row" style={{ alignItems: 'baseline' }}>
                <span style={{ fontSize: 30, fontWeight: 800 }}>{Number(e.price) > 0 ? rupee(e.price) : 'मुफ़्त'}</span>
                {off > 0 && <><s className="muted">{rupee(e.mrp)}</s><span className="badge badge-red">{off}% OFF</span></>}
              </div>
              {[`${totalTests} फ़ुल मॉक टेस्ट${e.has_pre_mains ? ' (Pre + Mains)' : ''}`, `${d.pyq.length} पिछले वर्ष के प्रश्न पत्र`, 'हर प्रश्न की व्याख्या', 'ऐप में एक ही खाते से'].map((p) => (
                <span key={p} className="row" style={{ gap: 10, fontSize: 13.5 }}><Icon d={I.check} color="#45B058" size={16} sw={3} />{p}</span>
              ))}
              {d.is_enrolled ? (
                <><div className="alert alert-ok">यह परीक्षा आपके खाते में है</div><a href={appLink} className="btn btn-primary btn-lg">ऐप में टेस्ट दें</a></>
              ) : (
                <><Link href={`/checkout/${e.id}`} className="btn btn-primary btn-lg">अभी खरीदें <Icon d={I.arrow} color="#fff" /></Link><a href={appLink} className="btn btn-outline btn-lg">ऐप में खोलें</a></>
              )}
              <span className="row muted" style={{ justifyContent: 'center', gap: 6, fontSize: 12 }}><Icon d={I.lock} size={13} />Razorpay से सुरक्षित भुगतान</span>
            </div>
          </div>
        </aside>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
