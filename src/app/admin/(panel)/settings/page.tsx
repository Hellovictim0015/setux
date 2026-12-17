import { query, Row } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { getRazorpayKeys } from '@/lib/razorpay';
import { requireAdmin } from '@/lib/admin-session';
import Logo from '@/components/Logo';
import ConfirmButton from '@/components/ConfirmButton';
import { addAdminAction, changePasswordAction, deleteAdminAction, saveRazorpayAction, saveSettingsAction } from '../../actions';

const MSG: Record<string, string> = { general: 'सामान्य सेटिंग सेव हुई', tests: 'टेस्ट सेटिंग सेव हुई', app: 'ऐप सेटिंग सेव हुई', policies: 'नीतियाँ सेव हुईं', payment: 'Razorpay Key सेव हो गई', password: 'पासवर्ड बदल गया', admin: 'नया एडमिन जुड़ गया' };
const ERR: Record<string, string> = { wrong: 'मौजूदा पासवर्ड गलत है', short: 'नया पासवर्ड कम से कम 8 अक्षर का हो', admin: 'ईमेल और 8+ अक्षर का पासवर्ड डालें', exists: 'इस ईमेल से एडमिन पहले से है', rzp: 'Key ID सही नहीं है — rzp_test_ या rzp_live_ से शुरू होनी चाहिए', rzp_secret: 'Key Secret भी डालें' };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const me = await requireAdmin();
  const s = await getSettings();
  const admins = await query<Row>('SELECT id, name, email, role FROM admins ORDER BY id');
  const keys = await getRazorpayKeys();
  const keyId = keys.key_id;
  const hasSecret = !!keys.key_secret;
  const live = keyId.startsWith('rzp_live_');
  const ro = me.role !== 'super';
  return (
    <>
      <div className="page-head"><div><div className="crumbs">एडमिन › सेटिंग</div><h1>सेटिंग</h1><span className="muted small">ऐप, भुगतान, टेस्ट और एडमिन की सेटिंग</span></div></div>
      <div className="tabs"><a href="#general" className="on">सामान्य</a><a href="#payment">भुगतान</a><a href="#tests">टेस्ट</a><a href="#app">ऐप</a><a href="#admins">एडमिन व सुरक्षा</a><a href="#policies">नीतियाँ</a></div>
      {sp.saved && <div className="alert alert-ok">{MSG[sp.saved] ?? 'सेव हो गया'}</div>}
      {sp.error && <div className="alert alert-err">{ERR[sp.error] ?? 'कुछ गलत हुआ'}</div>}
      {ro && <div className="alert alert-info">आप कंटेंट एडमिन हैं — सेटिंग सिर्फ़ सुपर एडमिन बदल सकते हैं।</div>}
      <div className="cols">
        <form id="general" action={saveSettingsAction} className="card stack" style={{ flex: '1 1 460px' }}>
          <input type="hidden" name="section" value="general" />
          <div><h2 style={{ margin: 0 }}>सामान्य</h2><span className="muted small">ऐप का नाम, लोगो और संपर्क</span></div>
          <div className="row"><Logo box={64} dark={false} text={24} name={s.app_name} logoUrl={s.logo || null} />
            <label className="btn btn-sm">लोगो बदलें<input type="file" name="logo" accept="image/*" style={{ width: 160 }} /></label>
            {s.logo && <label className="check small"><input type="checkbox" name="remove_logo" /> पेंसिल वाला लोगो वापस लगाएँ</label>}</div>
          <div className="grid-2">
            <label className="field">ऐप का नाम<input name="app_name" defaultValue={s.app_name} /></label>
            <label className="field">टैगलाइन<input name="tagline" defaultValue={s.tagline} /></label>
            <label className="field">सपोर्ट ईमेल<input name="support_email" defaultValue={s.support_email} /></label>
            <label className="field">सपोर्ट फ़ोन / WhatsApp<input name="support_phone" defaultValue={s.support_phone} /></label>
            <label className="field span-all">पता<input name="support_address" defaultValue={s.support_address} /></label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={ro}>सेव करें</button>
        </form>

        <form id="payment" action={saveRazorpayAction} className="card stack" style={{ flex: '1 1 460px' }}>
          <div><h2 style={{ margin: 0 }}>भुगतान — Razorpay</h2><span className="muted small">Razorpay Dashboard › Settings › API Keys से Key ID और Key Secret यहाँ डालें</span></div>
          <div className="row"><span style={{ fontSize: 13, fontWeight: 600 }}>मोड</span><span className={`badge ${live ? 'badge-red' : 'badge-yellow'}`}>{!keyId ? 'Key अभी नहीं डाली' : live ? 'LIVE — असली भुगतान चालू' : 'TEST — असली पैसा नहीं कटेगा'}</span></div>
          <label className="field">Key ID <small>rzp_test_… या rzp_live_…</small><input name="razorpay_key_id" defaultValue={keyId} placeholder="rzp_test_XXXXXXXXXXXXXX" required pattern="rzp_(test|live)_[A-Za-z0-9]+" autoComplete="off" spellCheck={false} /></label>
          <label className="field">Key Secret <small>{hasSecret ? 'सेव है — बदलना हो तभी नई डालें' : 'अभी सेव नहीं है'}</small><input type="password" name="razorpay_key_secret" placeholder={hasSecret ? '•••••••••••• (खाली छोड़ें तो वही रहेगी)' : 'Key Secret'} required={!hasSecret} autoComplete="new-password" /></label>
          <span className="muted small">Secret एन्क्रिप्ट होकर डेटाबेस में रखी जाती है और यहाँ दोबारा कभी नहीं दिखती।</span>
          <button className="btn btn-primary" type="submit" disabled={ro}>सेव करें</button>
        </form>

        <form id="tests" action={saveSettingsAction} className="card stack" style={{ flex: '1 1 460px' }}>
          <input type="hidden" name="section" value="tests" />
          <div><h2 style={{ margin: 0 }}>टेस्ट की डिफ़ॉल्ट सेटिंग</h2><span className="muted small">जिस परीक्षा में अलग सेटिंग न हो, उस पर लगेगी</span></div>
          <div className="grid-3">
            <label className="field">समय (मिनट)<input type="number" name="default_duration" defaultValue={s.default_duration} /></label>
            <label className="field">सही उत्तर (+)<input type="number" step="0.01" name="default_marks" defaultValue={s.default_marks} /></label>
            <label className="field">नेगेटिव (−)<input type="number" step="0.01" name="default_negative" defaultValue={s.default_negative} /></label>
          </div>
          <span className="muted small">हर प्रश्न की अपनी मार्किंग MCQ फ़ॉर्म और JSON में सेट होती है।</span>
          <button className="btn btn-primary" type="submit" disabled={ro}>सेव करें</button>
        </form>

        <form id="app" action={saveSettingsAction} className="card stack" style={{ flex: '1 1 460px' }}>
          <input type="hidden" name="section" value="app" />
          <div><h2 style={{ margin: 0 }}>ऐप</h2><span className="muted small">मेंटेनेंस, रजिस्ट्रेशन और वर्ज़न</span></div>
          <label className="check" style={{ border: '1px solid #E3E8E4', borderRadius: 14, padding: '12px 14px' }}><input type="checkbox" name="maintenance" defaultChecked={s.maintenance === '1'} /> <span><b>मेंटेनेंस मोड</b><div className="muted small">चालू करने पर ऐप में &ldquo;जल्द वापस आएँगे&rdquo; दिखेगा</div></span></label>
          <label className="check" style={{ border: '1px solid #E3E8E4', borderRadius: 14, padding: '12px 14px' }}><input type="checkbox" name="registration_open" defaultChecked={s.registration_open !== '0'} /> <span><b>नए यूज़र का प्रवेश</b><div className="muted small">बंद करने पर नए नंबर OTP से लॉग-इन नहीं कर पाएँगे, सिर्फ़ पुराने यूज़र कर सकेंगे</div></span></label>
          <div className="grid-2">
            <label className="field">न्यूनतम ऐप वर्ज़न<input name="min_app_version" defaultValue={s.min_app_version} /></label>
            <label className="field">Play Store लिंक<input name="play_store_url" defaultValue={s.play_store_url} placeholder="https://play.google.com/store/apps/…" /></label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={ro}>सेव करें</button>
        </form>

        <div id="admins" className="card stack" style={{ flex: '1 1 460px' }}>
          <div><h2 style={{ margin: 0 }}>एडमिन व सुरक्षा</h2><span className="muted small">कौन एडमिन पैनल इस्तेमाल कर सकता है</span></div>
          {admins.map((a) => (
            <div key={a.id} className="row" style={{ borderBottom: '1px solid #F0F3F1', padding: '8px 0' }}>
              <span style={{ width: 38, height: 38, borderRadius: '50%', background: a.role === 'super' ? '#45B058' : '#F5A524', color: '#fff', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{a.name.slice(0, 1).toUpperCase()}</span>
              <span style={{ flex: 1 }}><b>{a.name}</b><div className="muted small">{a.email}</div></span>
              <span className={`badge ${a.role === 'super' ? 'badge-green' : 'badge-yellow'}`}>{a.role === 'super' ? 'सुपर एडमिन' : 'सिर्फ़ प्रश्न जोड़ें'}</span>
              {!ro && a.id !== me.id && <form action={deleteAdminAction} className="inline-form"><input type="hidden" name="id" value={a.id} /><ConfirmButton message="यह एडमिन हटाएँ?" className="btn btn-danger btn-sm">हटाएँ</ConfirmButton></form>}
            </div>
          ))}
          {!ro && (
            <form action={addAdminAction} className="grid-2" style={{ background: '#F4FAF5', border: '1.5px dashed #9FD8AC', borderRadius: 16, padding: 14 }}>
              <label className="field">नाम<input name="name" /></label>
              <label className="field">ईमेल<input type="email" name="email" required /></label>
              <label className="field">पासवर्ड<input type="password" name="password" required minLength={8} /></label>
              <label className="field">रोल<select name="role"><option value="content">सिर्फ़ प्रश्न जोड़ें</option><option value="super">सुपर एडमिन</option></select></label>
              <button className="btn span-all" type="submit">+ नया एडमिन जोड़ें</button>
            </form>
          )}
          <form action={changePasswordAction} className="stack" style={{ borderTop: '1px solid #E3E8E4', paddingTop: 16 }}>
            <b style={{ fontSize: 14 }}>अपना पासवर्ड बदलें</b>
            <div className="grid-2">
              <label className="field">मौजूदा पासवर्ड<input type="password" name="current" required autoComplete="current-password" /></label>
              <label className="field">नया पासवर्ड<input type="password" name="next" required minLength={8} autoComplete="new-password" /></label>
            </div>
            <button className="btn" type="submit">पासवर्ड बदलें</button>
          </form>
        </div>

        <form id="review" action={saveSettingsAction} className="card stack" style={{ flex: '1 1 460px' }}>
          <input type="hidden" name="section" value="review" />
          <div className="card-head" style={{ margin: 0 }}><h2 style={{ margin: 0 }}>Play Store रिव्यू लॉगिन</h2></div>
          <p className="muted small" style={{ margin: 0 }}>रिव्यूअर के लिए टेस्ट नंबर + फ़िक्स्ड OTP। इस नंबर पर कोई WhatsApp OTP नहीं जाता — यही OTP हमेशा चलता है। Play Console › App access में यही नंबर और OTP दें। खाली छोड़ेंगे तो बंद रहेगा।</p>
          <div className="grid-2">
            <label className="field">टेस्ट फ़ोन नंबर (10 अंक)<input name="review_phone" defaultValue={s.review_phone} inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="खाली = बंद" autoComplete="off" /></label>
            <label className="field">फ़िक्स्ड OTP (6 अंक)<input name="review_otp" defaultValue={s.review_otp} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="खाली = बंद" autoComplete="off" /></label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={ro}>सेव करें</button>
        </form>

        <form id="policies" action={saveSettingsAction} className="card stack" style={{ flex: '1 1 460px' }}>
          <input type="hidden" name="section" value="policies" />
          <div><h2 style={{ margin: 0 }}>नीतियाँ</h2><span className="muted small">वेबसाइट के Privacy / Terms / Refund पेज — Razorpay live करने से पहले ज़रूरी</span></div>
          <label className="field">Privacy Policy<textarea name="policy_privacy" rows={5} defaultValue={s.policy_privacy} /></label>
          <label className="field">Terms & Conditions<textarea name="policy_terms" rows={5} defaultValue={s.policy_terms} /></label>
          <label className="field">Refund Policy<textarea name="policy_refund" rows={5} defaultValue={s.policy_refund} /></label>
          <label className="field">Payment Policy<textarea name="policy_payment" rows={5} defaultValue={s.policy_payment} /></label>
          <button className="btn btn-primary" type="submit" disabled={ro}>सेव करें</button>
        </form>
      </div>
    </>
  );
}
