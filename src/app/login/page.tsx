import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { PageHero, SiteFooter } from '@/components/Site';
import Icon, { I } from '@/components/Icon';
import { webSendOtp, webVerifyOtp } from '../site-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'खाता', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ phone?: string; sent?: string; error?: string; next?: string }> }) {
  const sp = await searchParams;
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  const next = sp.next && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/account';
  if (user) redirect(next);
  const phone = /^\d{10}$/.test(sp.phone || '') ? sp.phone! : '';
  const card = { width: '100%', maxWidth: 460, padding: 32, gap: 18, boxShadow: '0 24px 54px rgba(22,32,26,0.12)' } as const;
  return (
    <>
      <PageHero s={s} active="login" loggedIn={false} crumb={<><Link href="/">होम</Link> › लॉग-इन</>} title="आपका स्वागत है" sub="अपने WhatsApp नंबर से OTP के साथ लॉग-इन करें — एक ही खाता ऐप और वेबसाइट दोनों पर चलेगा।" />
      <div className="wrap" style={{ marginTop: -40, position: 'relative', display: 'flex', justifyContent: 'center' }}>
        {!phone ? (
          <form action={webSendOtp} className="web-card stack" style={card}>
            <input type="hidden" name="next" value={next} />
            {sp.error && <div className="alert alert-err">{sp.error}</div>}
            <label className="field">WhatsApp नंबर<input name="phone" required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" autoComplete="tel-national" placeholder="10 अंकों का WhatsApp नंबर" /></label>
            <button className="btn btn-primary btn-lg" type="submit">WhatsApp पर OTP भेजें <Icon d={I.arrow} color="#fff" /></button>
            <span className="muted small" style={{ textAlign: 'center', lineHeight: 1.6 }}>नया खाता अलग से नहीं बनाना — पहली बार लॉग-इन करते ही खाता बन जाएगा।<br />आगे बढ़कर आप हमारी <Link href="/policy/terms">शर्तें</Link> और <Link href="/policy/privacy">प्राइवेसी पॉलिसी</Link> मानते हैं।</span>
          </form>
        ) : (
          <div className="web-card stack" style={card}>
            <form action={webVerifyOtp} className="stack" style={{ gap: 18 }}>
              <input type="hidden" name="next" value={next} />
              <input type="hidden" name="phone" value={phone} />
              {sp.error ? <div className="alert alert-err">{sp.error}</div> : sp.sent ? <div className="alert">+91 {phone} पर WhatsApp में OTP भेजा गया है।</div> : null}
              <label className="field">6 अंकों का OTP<input name="otp" required autoFocus inputMode="numeric" maxLength={6} pattern="[0-9]{6}" autoComplete="one-time-code" placeholder="______" style={{ letterSpacing: 8, fontSize: 22, textAlign: 'center' }} /></label>
              <button className="btn btn-primary btn-lg" type="submit">लॉग-इन करें <Icon d={I.arrow} color="#fff" /></button>
            </form>
            <form action={webSendOtp} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <input type="hidden" name="next" value={next} />
              <input type="hidden" name="phone" value={phone} />
              <input type="hidden" name="resend" value="1" />
              <Link href={`/login?next=${encodeURIComponent(next)}`} className="muted small">नंबर बदलें</Link>
              <button type="submit" className="muted small" style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit', textDecoration: 'underline' }}>OTP दोबारा भेजें</button>
            </form>
          </div>
        )}
      </div>
      <SiteFooter s={s} />
    </>
  );
}
