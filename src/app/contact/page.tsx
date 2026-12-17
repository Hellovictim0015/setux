import type { Metadata } from 'next';
import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { PageHero, SiteFooter } from '@/components/Site';
import Icon, { I } from '@/components/Icon';
import { sendContact } from '../site-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'संपर्क करें',
  description: 'SetuX से जुड़ा कोई सवाल या सुझाव? हमें संदेश भेजें — हम जल्द जवाब देंगे।',
  alternates: { canonical: '/contact' },
};

export default async function Contact({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const sp = await searchParams;
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  const ways = [
    { l: 'ईमेल', v: s.support_email || '—', icon: I.mail, soft: '#E7F6EB', fg: '#2F8F46' },
    { l: 'फ़ोन / WhatsApp', v: s.support_phone || '—', icon: I.phone, soft: '#FFF4E0', fg: '#9A5B00' },
    { l: 'पता', v: s.support_address || '—', icon: I.pin, soft: '#E8F1FB', fg: '#1F5FA8' },
  ];
  return (
    <>
      <PageHero s={s} active="contact" loggedIn={!!user} crumb={<><Link href="/">होम</Link> › संपर्क</>} title="संपर्क करें" sub="कोई सवाल, सुझाव या भुगतान की समस्या? हमें लिखें — हम जल्द जवाब देंगे।" />
      <div className="wrap cols" style={{ marginTop: -40, position: 'relative', gap: 24 }}>
        <div className="stack" style={{ flex: '1 1 320px' }}>
          {ways.map((w) => (
            <div key={w.l} className="web-card row" style={{ padding: 18, gap: 14 }}>
              <span style={{ width: 48, height: 48, borderRadius: 14, background: w.soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={w.icon} color={w.fg} size={22} /></span>
              <span><span className="muted small">{w.l}</span><div style={{ fontSize: 16, fontWeight: 700 }}>{w.v}</div></span>
            </div>
          ))}
          <div className="web-card stack" style={{ padding: 18, background: '#FFF9EE', borderColor: '#F7D9A3', gap: 6 }}>
            <b>भुगतान से जुड़ी समस्या?</b>
            <span className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>पैसा कट गया पर टेस्ट नहीं खुले, तो फ़ॉर्म में अपना Razorpay Payment ID ज़रूर लिखें।</span>
          </div>
        </div>
        <form action={sendContact} className="web-card stack" style={{ flex: '2 1 520px', boxShadow: '0 20px 44px rgba(22,32,26,0.08)' }}>
          <h2 style={{ margin: 0 }}>हमें संदेश भेजें</h2>
          {sp.sent && <div className="alert alert-ok">संदेश भेज दिया गया — हम जल्द जवाब देंगे।</div>}
          {sp.error && <div className="alert alert-err">नाम और संदेश लिखें</div>}
          <div className="grid-2">
            <label className="field">आपका नाम<input name="name" required defaultValue={user?.name ?? ''} /></label>
            <label className="field">मोबाइल नंबर<input name="phone" defaultValue={user?.phone ?? ''} /></label>
            <label className="field">ईमेल<input type="email" name="email" defaultValue={user?.email ?? ''} /></label>
            <label className="field">विषय<select name="subject"><option>भुगतान / टेस्ट नहीं खुला</option><option>प्रश्न में गलती</option><option>खाता / लॉग-इन</option><option>अन्य</option></select></label>
          </div>
          <label className="field">Payment ID <small>भुगतान की समस्या हो तो</small><input name="payment_id" placeholder="pay_XXXXXXXXXXXX" /></label>
          <label className="field">संदेश<textarea name="message" rows={5} required /></label>
          <button className="btn btn-primary btn-lg" type="submit">संदेश भेजें <Icon d={I.arrow} color="#fff" /></button>
        </form>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
