import type { Metadata } from 'next';
import Link from 'next/link';
import { query, Row } from '@/lib/db';
import { STAGE_LABEL, Stage } from '@/lib/exam';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { PageHero, SiteFooter } from '@/components/Site';
import Icon, { I } from '@/components/Icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'पिछले वर्षों के प्रश्न पत्र (PYQ) — साल और शिफ़्ट के अनुसार',
  description: 'SSC, रेलवे, बैंकिंग, UPSC और राज्य परीक्षाओं के पिछले वर्षों के असली प्रश्न पत्र — साल और शिफ़्ट के हिसाब से ऑनलाइन प्रैक्टिस करें, व्याख्या के साथ।',
  alternates: { canonical: '/pyq' },
};

export default async function PyqPage({ searchParams }: { searchParams: Promise<{ exam?: string; year?: string; stage?: string }> }) {
  const sp = await searchParams;
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  const where = ['p.is_published = 1', 'e.is_published = 1'];
  const params: unknown[] = [];
  if (Number(sp.exam)) { where.push('p.exam_id = ?'); params.push(Number(sp.exam)); }
  if (Number(sp.year)) { where.push('p.year = ?'); params.push(Number(sp.year)); }
  if (sp.stage === 'pre' || sp.stage === 'mains') { where.push('p.stage = ?'); params.push(sp.stage); }
  const [papers, exams, years] = await Promise.all([
    query<Row>(`SELECT p.*, e.title AS exam_title, e.slug AS exam_slug, (SELECT COUNT(*) FROM questions q WHERE q.paper_id = p.id) AS qcount
                FROM pyq_papers p JOIN exams e ON e.id = p.exam_id WHERE ${where.join(' AND ')} ORDER BY p.year DESC, p.id DESC LIMIT 60`, params),
    query<Row>('SELECT DISTINCT e.id, e.title FROM exams e JOIN pyq_papers p ON p.exam_id = e.id WHERE e.is_published = 1 ORDER BY e.title'),
    query<Row>('SELECT DISTINCT year FROM pyq_papers WHERE is_published = 1 ORDER BY year DESC'),
  ]);
  return (
    <>
      <PageHero s={s} active="pyq" loggedIn={!!user} crumb={<><Link href="/">होम</Link> › पिछले वर्ष के प्रश्न</>} title="पिछले वर्षों के प्रश्न पत्र (PYQ)" sub="असली परीक्षा के प्रश्नों पर प्रैक्टिस करें — साल, शिफ़्ट और चरण के हिसाब से, उत्तर और व्याख्या के साथ।" />
      <div className="wrap stack" style={{ marginTop: 28, gap: 22 }}>
        <form method="get" className="web-card row" style={{ padding: 16, alignItems: 'flex-end' }}>
          <label className="field" style={{ flex: '2 1 220px' }}>परीक्षा<select name="exam" defaultValue={sp.exam ?? ''}><option value="">सभी परीक्षाएँ</option>{exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
          <label className="field" style={{ flex: '1 1 140px' }}>साल<select name="year" defaultValue={sp.year ?? ''}><option value="">सभी</option>{years.map((y) => <option key={y.year}>{y.year}</option>)}</select></label>
          <label className="field" style={{ flex: '1 1 140px' }}>चरण<select name="stage" defaultValue={sp.stage ?? ''}><option value="">सभी</option><option value="pre">प्रारंभिक</option><option value="mains">मुख्य</option></select></label>
          <button className="btn btn-primary" type="submit" style={{ minHeight: 44 }}>फ़िल्टर करें</button>
        </form>
        {papers.length === 0 ? <div className="web-card empty">कोई प्रश्न पत्र नहीं मिला</div> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16 }}>
            {papers.map((p) => (
              <div key={p.id} className="web-card stack" style={{ padding: 18, gap: 12 }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span><span className="small" style={{ fontWeight: 600, color: '#2F8F46' }}>{p.exam_title}</span><div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>{p.year}</div></span>
                  {p.stage !== 'single' && <span className={`badge ${p.stage === 'mains' ? 'badge-yellow' : 'badge-green'}`}>{STAGE_LABEL[p.stage as Stage]}</span>}
                </div>
                <span className="muted small">{p.shift ? `${p.shift} · ` : ''}{p.qcount} प्रश्न · {p.duration_minutes} मिनट</span>
                <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid #F0F3F1', paddingTop: 12 }}>
                  <span className="small" style={{ fontWeight: 700, color: p.is_free ? '#2F8F46' : '#5E6A62' }}>{p.is_free ? 'मुफ़्त' : 'टेस्ट सीरीज़ के साथ'}</span>
                  <Link href={`/exams/${p.exam_slug || p.exam_id}#pyq`} className="btn btn-primary btn-sm">प्रैक्टिस करें <Icon d={I.arrow} color="#fff" size={15} /></Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <SiteFooter s={s} />
    </>
  );
}
