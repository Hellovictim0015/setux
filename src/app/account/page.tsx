import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { query, Row } from '@/lib/db';
import { EXAM_CARD_SELECT } from '@/lib/exam';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { ExamCard, PageHero, SiteFooter } from '@/components/Site';
import { webLogout } from '../site-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'खाता', robots: { index: false, follow: false } };

export default async function Account({ searchParams }: { searchParams: Promise<{ enrolled?: string }> }) {
  const sp = await searchParams;
  const user = await getWebUser();
  if (!user) redirect('/login?next=/account');
  const [s, exams, attempts] = await Promise.all([
    getSettings(),
    query<Row>(EXAM_CARD_SELECT.replace('FROM exams e', 'FROM enrollments en JOIN exams e ON e.id = en.exam_id') + ' WHERE en.user_id = ? ORDER BY en.id DESC', [user.id]),
    query<Row>(`SELECT a.id, a.kind, a.test_no, a.score, a.max_score, a.correct, a.wrong, a.created_at, e.title, p.year, m.title AS mock_title
                FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN pyq_papers p ON p.id = a.paper_id
                LEFT JOIN mock_tests m ON a.kind = 'mock' AND m.id = a.test_no AND m.exam_id = a.exam_id AND m.stage = a.stage WHERE a.user_id = ? ORDER BY a.id DESC LIMIT 20`, [user.id]),
  ]);
  return (
    <>
      <PageHero s={s} active="account" loggedIn crumb={<><Link href="/">होम</Link> › मेरा खाता</>} title={`नमस्ते, ${user.name}`} sub={`+91 ${user.phone}${user.email ? ' · ' + user.email : ''}`}>
        <form action={webLogout}><button className="btn btn-sm" style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,0.6)' }} type="submit">लॉग-आउट</button></form>
      </PageHero>
      <div className="wrap stack" style={{ marginTop: 28, gap: 24 }}>
        {sp.enrolled && <div className="alert alert-ok">भुगतान सफल! परीक्षा आपके खाते में जुड़ गई — ऐप में इसी मोबाइल नंबर से लॉग-इन करके टेस्ट दें।</div>}
        <div className="section-head" style={{ marginBottom: 0 }}><h2>मेरी परीक्षाएँ</h2>{s.play_store_url && <a className="btn btn-primary" href={s.play_store_url}>ऐप में टेस्ट दें</a>}</div>
        {exams.length === 0 ? <div className="web-card empty">अभी कोई परीक्षा नहीं — <Link href="/exams">परीक्षाएँ देखें</Link></div> : <div className="exam-grid">{exams.map((e, i) => <ExamCard key={e.id} e={e} i={i} />)}</div>}
        <div className="section-head" style={{ marginBottom: 0 }}><h2>हाल के परिणाम</h2></div>
        <div className="web-card">
          {attempts.length === 0 ? <div className="empty">टेस्ट देने के बाद परिणाम यहाँ दिखेंगे</div> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>परीक्षा</th><th>टेस्ट</th><th>अंक</th><th>सही / गलत</th><th>तारीख</th></tr></thead>
              <tbody>{attempts.map((a) => (
                <tr key={a.id}><td className="wrap">{a.title}</td><td>{a.kind === 'pyq' ? `PYQ ${a.year ?? ''}` : `मॉक टेस्ट ${a.test_no}`}</td>
                  <td><b>{Number(a.score)}</b> / {Number(a.max_score)}</td><td>{a.correct} / {a.wrong}</td><td className="muted small">{dateTime(a.created_at)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
