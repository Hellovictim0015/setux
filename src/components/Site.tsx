/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { Row } from '@/lib/db';
import type { Settings } from '@/lib/settings';
import { rupee } from '@/lib/format';
import Logo from './Logo';
import Icon, { I } from './Icon';

const NAV = [
  { key: 'exams', label: 'परीक्षाएँ', href: '/exams' },
  { key: 'pyq', label: 'पिछले वर्ष के प्रश्न', href: '/pyq' },
  { key: 'contact', label: 'संपर्क', href: '/contact' },
];

export function SiteNav({ s, active, loggedIn }: { s: Settings; active?: string; loggedIn: boolean }) {
  return (
    <header className="wrap site-nav">
      <Link href="/"><Logo name={s.app_name} logoUrl={s.logo || null} /></Link>
      <nav aria-label="मुख्य मेनू">
        {NAV.map((n) => <Link key={n.key} href={n.href} className={active === n.key ? 'on' : undefined}>{n.label}</Link>)}
        {loggedIn ? <Link href="/account" className={active === 'account' ? 'on' : undefined}>मेरा खाता</Link> : <Link href="/login" className={active === 'login' ? 'on' : undefined}>लॉग-इन</Link>}
        <a className="cta" href={s.play_store_url || '#'}>ऐप डाउनलोड करें</a>
      </nav>
    </header>
  );
}

/** Green curved header used by every inner page. */
export function PageHero({ s, active, loggedIn, crumb, title, sub, children }: { s: Settings; active?: string; loggedIn: boolean; crumb?: React.ReactNode; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <section className="site-hero">
      <span className="blob" style={{ top: -160, right: -120, width: 420, height: 420, background: 'rgba(255,255,255,0.10)' }} />
      <span className="blob" style={{ bottom: -180, left: -120, width: 340, height: 340, background: 'rgba(255,255,255,0.07)' }} />
      <SiteNav s={s} active={active} loggedIn={loggedIn} />
      <div className="wrap hero-title">
        {crumb && <span className="crumb">{crumb}</span>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {children}
      </div>
    </section>
  );
}

export function SiteFooter({ s }: { s: Settings }) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 420 }}>
          <Logo box={38} dark={false} text={18} name={s.app_name} logoUrl={s.logo || null} />
          <span className="muted small" style={{ lineHeight: 1.6 }}>सरकारी परीक्षाओं के लिए MCQ अभ्यास ऐप। यह एक निजी शैक्षिक मंच है, किसी सरकारी विभाग से संबद्ध नहीं।</span>
        </div>
        <nav aria-label="नीतियाँ">
          <Link href="/policy/privacy">Privacy Policy</Link><Link href="/policy/terms">Terms</Link><Link href="/policy/refund">Refund Policy</Link><Link href="/policy/payment">Payment Policy</Link><Link href="/delete-account">Delete Account</Link><Link href="/contact">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}

const SOFT = ['#E7F6EB', '#FFF4E0', '#FDECEE', '#E8F1FB'];
const FG = ['#2F8F46', '#9A5B00', '#B42318', '#1F5FA8'];

export function ExamCard({ e, i }: { e: Row; i: number }) {
  const off = e.mrp && Number(e.mrp) > Number(e.price) ? Math.round((1 - Number(e.price) / Number(e.mrp)) * 100) : 0;
  return (
    <Link href={`/exams/${e.slug || e.id}`} className="exam-card">
      <span className="img" style={{ background: SOFT[i % 4], color: FG[i % 4] }}>
        {e.image ? <img src={e.image} alt={e.title} /> : <Icon d={I.img} size={34} color={FG[i % 4]} />}
        {off > 0 && <span className="tag">{off}% OFF</span>}
        <span className="mode">{e.has_pre_mains ? 'Pre + Mains' : 'एक चरण'}</span>
      </span>
      <span className="body">
        {e.category_name && <span className="cat">{e.category_name}</span>}
        <h3>{e.title}</h3>
        <span className="meta">{Number(e.question_count)} MCQ · {Number(e.pyq_count)} PYQ{e.language ? ` · ${e.language}` : ''}</span>
        <span className="foot">
          <span className="price">{Number(e.price) > 0 ? rupee(e.price) : 'मुफ़्त'}{off > 0 && <s>{rupee(e.mrp)}</s>}</span>
          <span className="btn btn-primary btn-sm">देखें</span>
        </span>
      </span>
    </Link>
  );
}
