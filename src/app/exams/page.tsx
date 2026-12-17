import Link from 'next/link';
import type { Metadata } from 'next';
import { query, queryOne, Row } from '@/lib/db';
import { EXAM_CARD_SELECT } from '@/lib/exam';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { ExamCard, PageHero, SiteFooter } from '@/components/Site';
import Icon, { I } from '@/components/Icon';

export const dynamic = 'force-dynamic';
const PER_PAGE = 12;

type Sp = { category?: string; q?: string; sort?: string; page?: string };

async function catFromParam(v?: string) {
  if (!v) return null;
  return queryOne<Row>(`SELECT id, name, slug FROM categories WHERE is_active = 1 AND ${/^\d+$/.test(v) ? 'id' : 'slug'} = ?`, [v]);
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Sp> }): Promise<Metadata> {
  const sp = await searchParams;
  const c = await catFromParam(sp.category);
  const title = c ? `${c.name} परीक्षाएँ — मॉक टेस्ट और PYQ` : 'सभी सरकारी परीक्षाएँ — मॉक टेस्ट सीरीज़';
  const description = c
    ? `${c.name} की सभी परीक्षाओं के मॉक टेस्ट, विषयवार सिलेबस और पिछले वर्षों के प्रश्न पत्र — SetuX पर प्रैक्टिस करें।`
    : 'SSC, रेलवे, बैंकिंग, UPSC और राज्य PSC की टेस्ट सीरीज़ — हर टेस्ट में MCQ, पिछले वर्षों के प्रश्न पत्र और व्याख्या।';
  const page = Math.max(1, Number(sp.page || 1));
  const qs = new URLSearchParams();
  if (c) qs.set('category', c.slug || String(c.id));
  if (page > 1) qs.set('page', String(page));
  const url = `/exams${qs.size ? `?${qs}` : ''}`;
  return {
    title, description, alternates: { canonical: url },
    // search-result and sorted views are not worth indexing
    robots: sp.q || sp.sort ? { index: false, follow: true } : undefined,
    openGraph: { type: 'website', url, title, description, locale: 'hi_IN' },
  };
}

export default async function ExamsPage({ searchParams }: { searchParams: Promise<Sp> }) {
  const sp = await searchParams;
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  const catRow = await catFromParam(sp.category);
  const cat = catRow ? Number(catRow.id) : 0;
  const page = Math.max(1, Number(sp.page || 1));
  const where = ['e.is_published = 1'];
  const params: unknown[] = [];
  if (cat) { where.push('e.category_id = ?'); params.push(cat); }
  if (sp.q) { where.push('(e.title LIKE ? OR c.name LIKE ?)'); params.push(`%${sp.q}%`, `%${sp.q}%`); }
  const order = sp.sort === 'price' ? 'e.price ASC' : sp.sort === 'popular' ? '(SELECT COUNT(*) FROM enrollments en WHERE en.exam_id = e.id) DESC' : 'e.created_at DESC';
  const [cats, exams, total] = await Promise.all([
    query<Row>('SELECT id, name, slug FROM categories WHERE is_active = 1 ORDER BY home_order, name'),
    query<Row>(`${EXAM_CARD_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`, [...params, PER_PAGE, (page - 1) * PER_PAGE]),
    query<Row>(`SELECT COUNT(*) AS n FROM exams e LEFT JOIN categories c ON c.id = e.category_id WHERE ${where.join(' AND ')}`, params),
  ]);
  const pages = Math.max(1, Math.ceil(Number(total[0]?.n ?? 0) / PER_PAGE));
  const link = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const m = { category: catRow ? catRow.slug || catRow.id : undefined, q: sp.q, sort: sp.sort, ...o };
    for (const [k, v] of Object.entries(m)) if (v) p.set(k, String(v));
    return `/exams${p.size ? '?' + p : ''}`;
  };
  return (
    <>
      <PageHero s={s} active="exams" loggedIn={!!user} crumb={<><Link href="/">होम</Link> › परीक्षाएँ</>} title="सभी परीक्षाएँ" sub="अपनी परीक्षा चुनें — हर टेस्ट सीरीज़ में मॉक टेस्ट और पिछले वर्षों के प्रश्न पत्र।">
        <form method="get" style={{ marginTop: 10, maxWidth: 620, display: 'flex', alignItems: 'center', gap: 10, height: 56, background: '#fff', borderRadius: 16, padding: '0 8px 0 16px', boxShadow: '0 12px 28px rgba(0,0,0,0.12)' }}>
          <Icon d={I.search} color="#5E6A62" />
          {cat > 0 && <input type="hidden" name="category" value={String(catRow?.slug || cat)} />}
          <input name="q" defaultValue={sp.q ?? ''} aria-label="परीक्षा खोजें" placeholder="परीक्षा का नाम लिखें — जैसे SSC CGL" style={{ border: 'none', outline: 'none', flex: 1, minWidth: 0, font: 'inherit', fontSize: 14.5, color: '#16201A' }} />
          <button className="btn btn-primary" type="submit">खोजें</button>
        </form>
      </PageHero>
      <div className="wrap stack" style={{ marginTop: 28, gap: 22 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="chips">
            <Link href={link({ category: undefined, page: undefined })} className={`chip ${!cat ? 'on' : ''}`}>सभी</Link>
            {cats.map((c) => <Link key={c.id} href={link({ category: c.slug || c.id, page: undefined })} className={`chip ${cat === c.id ? 'on' : ''}`}>{c.name}</Link>)}
          </div>
          <div className="seg">
            <Link href={link({ sort: undefined, page: undefined })} className={!sp.sort ? 'on' : undefined}>नई पहले</Link>
            <Link href={link({ sort: 'popular', page: undefined })} className={sp.sort === 'popular' ? 'on' : undefined}>लोकप्रिय</Link>
            <Link href={link({ sort: 'price', page: undefined })} className={sp.sort === 'price' ? 'on' : undefined}>कम कीमत</Link>
          </div>
        </div>
        <span className="muted small">{total[0]?.n ?? 0} टेस्ट सीरीज़ मिलीं</span>
        {exams.length === 0 ? <div className="web-card empty">कोई परीक्षा नहीं मिली</div> : <div className="exam-grid">{exams.map((e, i) => <ExamCard key={e.id} e={e} i={i} />)}</div>}
        {pages > 1 && (
          <nav aria-label="पेज" className="row" style={{ justifyContent: 'center' }}>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <Link key={n} href={link({ page: n })} className={`btn ${n === page ? 'btn-primary' : ''}`} style={{ width: 44, padding: 0 }}>{n}</Link>)}
          </nav>
        )}
      </div>
      <SiteFooter s={s} />
    </>
  );
}
