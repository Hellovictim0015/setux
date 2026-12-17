import Logo from '@/components/Logo';
import Icon, { I } from '@/components/Icon';
import { getSettings } from '@/lib/settings';
import { loginAction } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await getSettings();
  return (
    <div className="login-wrap">
      <section className="login-hero">
        <span className="blob" style={{ top: -140, right: -120, width: 420, height: 420, background: 'rgba(255,255,255,0.10)' }} />
        <span className="blob" style={{ bottom: -160, left: -100, width: 340, height: 340, background: 'rgba(255,255,255,0.07)' }} />
        <div style={{ position: 'relative' }}><Logo box={48} text={23} name={s.app_name} logoUrl={s.logo || null} /></div>
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1>एडमिन पैनल में<br /><span style={{ color: '#FFF4C2' }}>आपका स्वागत है</span></h1>
          <p>परीक्षाएँ, विषय, MCQ, पिछले वर्ष के प्रश्न पत्र और ऐप का होम पेज — सब कुछ यहीं से मैनेज करें।</p>
        </div>
        <div className="row" style={{ position: 'relative' }}>
          <span className="pill">परीक्षा → विषय → MCQ</span>
          <span className="pill">प्रश्न और विकल्प में इमेज</span>
          <span className="pill">JSON अपलोड</span>
        </div>
      </section>
      <section className="login-form">
        <form action={loginAction}>
          <div className="stack" style={{ gap: 6 }}>
            <h2 style={{ fontSize: 26, fontWeight: 700 }}>लॉग-इन करें</h2>
            <span className="muted small">अपने एडमिन ईमेल और पासवर्ड से</span>
          </div>
          {error && <div className="alert alert-err">ईमेल या पासवर्ड गलत है</div>}
          <label className="field">ईमेल<input type="email" name="email" required autoComplete="username" placeholder="admin@example.com" /></label>
          <label className="field">पासवर्ड<input type="password" name="password" required autoComplete="current-password" /></label>
          <label className="check small"><input type="checkbox" name="remember" /> मुझे याद रखें (30 दिन)</label>
          <button className="btn btn-primary btn-lg" type="submit">लॉग-इन करें <Icon d={I.arrow} color="#fff" /></button>
          <span className="row muted small" style={{ justifyContent: 'center', gap: 6 }}><Icon d={I.lock} size={14} />सिर्फ़ अधिकृत एडमिन के लिए</span>
        </form>
      </section>
    </div>
  );
}
