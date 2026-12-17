import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { PageHero, SiteFooter } from '@/components/Site';
import { DEFAULT_POLICIES, SUPPORT_EMAIL, SUPPORT_PHONE, type PolicyKey } from '@/lib/policies';

export const dynamic = 'force-dynamic';
const DOCS = { privacy: 'Privacy Policy', terms: 'Terms & Conditions', refund: 'Refund & Cancellation Policy', payment: 'Payment Policy', contact: 'Contact Us' } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug as keyof typeof DOCS;
  if (!DOCS[slug]) return { title: 'पेज नहीं मिला', robots: { index: false } };
  return { title: DOCS[slug], description: `SetuX — ${DOCS[slug]}`, alternates: { canonical: `/policy/${slug}` } };
}

export default async function Policy({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug as keyof typeof DOCS;
  if (!DOCS[slug]) notFound();
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  const body = slug === 'contact'
    ? `ईमेल: ${s.support_email || SUPPORT_EMAIL}\nफ़ोन: ${s.support_phone || SUPPORT_PHONE}\nपता: ${s.support_address || '[YOUR BUSINESS ADDRESS]'}`
    : s[`policy_${slug}`] || DEFAULT_POLICIES[slug as PolicyKey];
  return (
    <>
      <PageHero s={s} loggedIn={!!user} crumb={<><Link href="/">होम</Link> › नीतियाँ</>} title="नीतियाँ" sub="Privacy, शर्तें, पेमेंट और रिफ़ंड" />
      <div className="wrap cols" style={{ marginTop: -40, position: 'relative', gap: 24 }}>
        <nav aria-label="नीतियाँ" className="web-card stack" style={{ flex: '1 1 220px', maxWidth: 280, padding: 12, gap: 4 }}>
          {(Object.keys(DOCS) as (keyof typeof DOCS)[]).map((k) => (
            <Link key={k} href={`/policy/${k}`} style={{ minHeight: 46, padding: '0 14px', borderRadius: 12, display: 'flex', alignItems: 'center', fontWeight: k === slug ? 700 : 500, background: k === slug ? '#E7F6EB' : 'transparent', color: k === slug ? '#2F8F46' : '#16201A' }}>{DOCS[k]}</Link>
          ))}
        </nav>
        <article className="web-card policy" style={{ flex: '3 1 560px', padding: 32 }}>
          <h2>{DOCS[slug]}</h2>
          {body.split('\n').filter(Boolean).map((p, i) =>
            p.startsWith('## ') ? <h3 key={i} style={{ marginTop: 22 }}>{p.slice(3)}</h3> : p.startsWith('- ') ? <p key={i} style={{ paddingLeft: 18, textIndent: -14 }}>• {p.slice(2)}</p> : <p key={i}>{p}</p>)}
        </article>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
