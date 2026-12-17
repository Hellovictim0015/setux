import type { Metadata } from 'next';
import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { getWebUser } from '@/lib/api';
import { PageHero, SiteFooter } from '@/components/Site';
import Icon, { I } from '@/components/Icon';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/policies';
import { webDeleteAccount, webDeleteSendOtp } from '../site-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Delete Account — अकाउंट डिलीट करें',
  description: 'How to delete your SetuX account and data: enter your mobile number, verify the OTP and your account is deleted.',
  alternates: { canonical: '/delete-account' },
};

export default async function DeleteAccount({ searchParams }: { searchParams: Promise<{ phone?: string; sent?: string; error?: string; done?: string }> }) {
  const sp = await searchParams;
  const [s, user] = await Promise.all([getSettings(), getWebUser()]);
  const phone = /^\d{10}$/.test(sp.phone || '') ? sp.phone! : '';
  const email = s.support_email || SUPPORT_EMAIL;
  const tel = s.support_phone || SUPPORT_PHONE;
  const card = { width: '100%', padding: 28, gap: 16 } as const;
  return (
    <>
      <PageHero s={s} loggedIn={!!user} crumb={<><Link href="/">होम</Link> › अकाउंट डिलीट</>} title="Delete your account" sub="अपना SetuX अकाउंट और डेटा डिलीट करें" />
      <div className="wrap cols" style={{ marginTop: -40, position: 'relative', gap: 24, alignItems: 'flex-start' }}>
        <article className="web-card policy" style={{ flex: '3 1 480px', padding: 32 }}>
          <h2>How to delete your account</h2>
          <p>You can delete your SetuX account yourself, right here, in 3 steps. The same account is used in the SetuX app and on this website.</p>
          <p>अपना अकाउंट आप यहीं से खुद डिलीट कर सकते हैं — ऐप और वेबसाइट का खाता एक ही है।</p>
          <h3 style={{ marginTop: 22 }}>Steps / तरीका</h3>
          <p>1. Enter the mobile (WhatsApp) number of your account and tap “Send OTP”. / अकाउंट वाला नंबर डालकर “OTP भेजें” दबाएँ।</p>
          <p>2. Enter the 6-digit OTP that arrives on WhatsApp. / WhatsApp पर आया 6 अंकों का OTP डालें।</p>
          <p>3. Tick the confirmation box and tap “Delete my account”. / पुष्टि वाला बॉक्स टिक करके “अकाउंट डिलीट करें” दबाएँ।</p>
          <h3 style={{ marginTop: 22 }}>What is deleted / क्या डिलीट होगा</h3>
          <p>• Your profile: name, mobile number, email and the exam you are preparing for.</p>
          <p>• Your test history: all attempts, answers, scores and results.</p>
          <p>• Your purchased-exam access and any exams assigned to you. This cannot be undone, and you will not get access again without buying the exam again.</p>
          <h3 style={{ marginTop: 22 }}>What we keep / क्या रखा जाता है</h3>
          <p>• Payment records (order amount, date and Razorpay payment id) are kept for tax and accounting rules. They are no longer linked to your name or number.</p>
          <h3 style={{ marginTop: 22 }}>Timeline / समय</h3>
          <p>The deletion happens immediately after the OTP is verified. Copies in server backups are removed in the normal backup cycle (up to 30 days).</p>
          <h3 style={{ marginTop: 22 }}>Cannot use the form? / फ़ॉर्म नहीं चल रहा?</h3>
          <p>Email us at {email} from the address you used with us, or call/WhatsApp {tel}, with your registered mobile number and the words “Delete my account”. We will delete it within 7 days. See also our <Link href="/policy/privacy">Privacy Policy</Link> and <Link href="/policy/refund">Refund Policy</Link>.</p>
        </article>

        <div style={{ flex: '2 1 360px', maxWidth: 480 }}>
          {sp.done ? (
            <div className="web-card stack" style={card}>
              <div className="alert">आपका अकाउंट और उससे जुड़ा डेटा डिलीट हो गया है। Your account has been deleted.</div>
              <Link href="/" className="btn btn-primary">होम पर जाएँ</Link>
            </div>
          ) : !phone ? (
            <form action={webDeleteSendOtp} className="web-card stack" style={card}>
              <b style={{ fontSize: 18 }}>Delete my account</b>
              {sp.error && <div className="alert alert-err">{sp.error}</div>}
              <label className="field">मोबाइल (WhatsApp) नंबर<input name="phone" required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" autoComplete="tel-national" placeholder="10 अंकों का नंबर" /></label>
              <button className="btn btn-primary btn-lg" type="submit">WhatsApp पर OTP भेजें <Icon d={I.arrow} color="#fff" /></button>
              <span className="muted small" style={{ lineHeight: 1.6 }}>अगर इस नंबर पर अकाउंट है तो उस पर OTP जाएगा।</span>
            </form>
          ) : (
            <div className="web-card stack" style={card}>
              <form action={webDeleteAccount} className="stack" style={{ gap: 16 }}>
                <input type="hidden" name="phone" value={phone} />
                <b style={{ fontSize: 18 }}>Confirm deletion</b>
                {sp.error ? <div className="alert alert-err">{sp.error}</div> : <div className="alert">+91 {phone} पर OTP भेजा गया है (अगर इस नंबर पर अकाउंट है)।</div>}
                <label className="field">6 अंकों का OTP<input name="otp" required autoFocus inputMode="numeric" maxLength={6} pattern="[0-9]{6}" autoComplete="one-time-code" placeholder="______" style={{ letterSpacing: 8, fontSize: 22, textAlign: 'center' }} /></label>
                <label className="check small"><input type="checkbox" name="confirm" /> मैं समझता/समझती हूँ कि मेरा अकाउंट, टेस्ट हिस्ट्री और खरीदी हुई परीक्षाओं का एक्सेस हमेशा के लिए डिलीट हो जाएगा और वापस नहीं आएगा।</label>
                <button className="btn btn-lg" type="submit" style={{ background: '#B42318', color: '#fff' }}>अकाउंट हमेशा के लिए डिलीट करें</button>
              </form>
              <Link href="/delete-account" className="muted small" style={{ textAlign: 'center' }}>नंबर बदलें</Link>
            </div>
          )}
        </div>
      </div>
      <SiteFooter s={s} />
    </>
  );
}
