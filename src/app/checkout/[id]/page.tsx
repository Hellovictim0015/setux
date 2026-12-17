import type { Metadata } from 'next';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { queryOne, Row } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { isEnrolled } from '@/lib/exam';
import { rupee } from '@/lib/format';
import { PageHero, SiteFooter } from '@/components/Site';
import CheckoutButton from '@/components/CheckoutButton';
import Icon, { I } from '@/components/Icon';

export const dynamic = 'force-dynamic';
const METHODS = [['upi', 'UPI', 'PhonePe, Google Pay, Paytm या UPI ID'], ['card', 'डेबिट / क्रेडिट कार्ड', 'Visa, RuPay, Mastercard'], ['netbanking', 'नेट बैंकिंग', 'सभी प्रमुख बैंक'], ['wallet', 'वॉलेट', 'Paytm, Mobikwik और अन्य']];

export const metadata: Metadata = { title: 'खाता', robots: { index: false, follow: false } };

export default async function Checkout({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const user = await getWebUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/checkout/${id}`)}`);
  const [s, e] = await Promise.all([getSettings(), queryOne<Row>('SELECT id, title, slug, image, price, mrp FROM exams WHERE id = ? AND is_published = 1', [id])]);
  if (!e) notFound();
  if (await isEnrolled(user.id, id)) redirect('/account?enrolled=1');
  const m = METHODS.some(([k]) => k === sp.m) ? sp.m! : 'upi';
  const price = Number(e.price), mrp = e.mrp ? Number(e.mrp) : price;
  return (
    <>
      <PageHero s={s} loggedIn crumb={<><Link href="/">होम</Link> › <Link href={`/exams/${e.slug || e.id}`}>{e.title}</Link> › भुगतान</>} title="भुगतान" sub="भुगतान होते ही सभी टेस्ट आपके खाते में खुल जाएँगे — ऐप और वेबसाइट दोनों पर।" />
      <div className="wrap cols" style={{ marginTop: -40, position: 'relative', gap: 24 }}>
        <div className="web-card stack" style={{ flex: '2 1 560px' }}>
          <h2 style={{ margin: 0 }}>भुगतान का तरीका चुनें</h2>
          {METHODS.map(([k, t, d]) => (
            <Link key={k} href={`/checkout/${e.id}?m=${k}`} scroll={false} className="row" style={{ border: m === k ? '1.5px solid #45B058' : '1px solid #E3E8E4', background: m === k ? '#E7F6EB' : '#fff', borderRadius: 18, padding: '16px 18px', color: '#16201A' }}>
              <span style={{ flex: 1 }}><b style={{ fontSize: 15.5 }}>{t}</b><div className="muted small">{d}</div></span>
              <span style={{ width: 24, height: 24, borderRadius: '50%', border: `2px solid ${m === k ? '#45B058' : '#B7C0BA'}`, background: m === k ? '#45B058' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={I.check} color="#fff" size={13} sw={3.5} /></span>
            </Link>
          ))}
          <span className="muted small">Razorpay की सुरक्षित विंडो खुलेगी — वहाँ आप तरीका बदल भी सकते हैं।</span>
        </div>
        <aside className="web-card stack" style={{ flex: '1 1 320px', boxShadow: '0 20px 44px rgba(22,32,26,0.10)' }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>ऑर्डर सारांश</h2>
          <div className="row" style={{ gap: 12 }}>
            <span style={{ width: 64, height: 52, borderRadius: 12, background: '#E7F6EB', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{e.image ? <img src={e.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon d={I.img} color="#2F8F46" />}</span>
            <b style={{ flex: 1, fontSize: 14.5 }}>{e.title}</b>
          </div>
          <div style={{ height: 1, background: '#E3E8E4' }} />
          <div className="row" style={{ justifyContent: 'space-between', fontSize: 14 }}><span className="muted">कीमत</span><span>{rupee(mrp)}</span></div>
          {mrp > price && <div className="row" style={{ justifyContent: 'space-between', fontSize: 14 }}><span className="muted">छूट</span><span style={{ color: '#2F8F46' }}>− {rupee(mrp - price)}</span></div>}
          <div style={{ height: 1, background: '#E3E8E4' }} />
          <div className="row" style={{ justifyContent: 'space-between', fontSize: 18, fontWeight: 800 }}><span>कुल</span><span>{rupee(price)}</span></div>
          <CheckoutButton examId={e.id} label={price > 0 ? `${rupee(price)} भुगतान करें` : 'मुफ़्त में पाएँ'} method={m} />
          <span className="row muted" style={{ justifyContent: 'center', gap: 6, fontSize: 12 }}><Icon d={I.lock} size={13} />Razorpay से सुरक्षित भुगतान · तुरंत अनलॉक</span>
        </aside>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
