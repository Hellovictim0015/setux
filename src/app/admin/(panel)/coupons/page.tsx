import { query, Row } from '@/lib/db';
import Icon, { I } from '@/components/Icon';
import ConfirmButton from '@/components/ConfirmButton';
import { createCoupon, deleteCoupon, toggleCoupon } from '../../actions';

export const dynamic = 'force-dynamic';

function label(c: Row) {
  return c.discount_type === 'percent' ? `${Number(c.value)}% छूट` : `₹${Number(c.value)} छूट`;
}

export default async function Coupons({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const rows = await query<Row>("SELECT *, (expires_on IS NOT NULL AND expires_on < CURDATE()) AS expired, DATE_FORMAT(expires_on, '%d-%m-%Y') AS exp_txt FROM coupons ORDER BY id DESC");
  return (
    <>
      <div className="page-head"><div><div className="crumbs">एडमिन › कूपन कोड</div><h1>कूपन कोड</h1><span className="muted small">चालू कूपन ऐप के होम पर सर्च बार के नीचे एक-एक करके स्क्रॉल होते हैं, और भुगतान पर छूट देते हैं।</span></div></div>
      {sp.saved && <div className="alert alert-ok">कूपन बन गया</div>}
      {sp.error === 'code' && <div className="alert alert-err">कूपन कोड डालें (अक्षर / अंक)</div>}
      {sp.error === 'value' && <div className="alert alert-err">छूट सही डालें (प्रतिशत 1–100, या ₹ में रकम)</div>}
      {sp.error === 'dup' && <div className="alert alert-err">यह कूपन कोड पहले से है</div>}
      <div className="cols">
        <form action={createCoupon} className="card stack col-side">
          <h2 style={{ margin: 0 }}>नया कूपन बनाएँ</h2>
          <label className="field">कूपन कोड<input name="code" required placeholder="जैसे: SETUX20" style={{ textTransform: 'uppercase' }} maxLength={40} /></label>
          <div className="grid-2">
            <label className="field">छूट का प्रकार
              <select name="discount_type" defaultValue="percent"><option value="percent">प्रतिशत (%)</option><option value="flat">सीधे ₹ में</option></select>
            </label>
            <label className="field">छूट <small>% या ₹</small><input type="number" step="0.01" min="0" name="value" required placeholder="20" /></label>
            <label className="field">अधिकतम छूट (₹) <small>सिर्फ़ % में</small><input type="number" step="0.01" min="0" name="max_discount" placeholder="जैसे 100" /></label>
            <label className="field">न्यूनतम कीमत (₹)<input type="number" step="0.01" min="0" name="min_amount" defaultValue={0} /></label>
            <label className="field">कितनी बार चलेगा <small>खाली = असीमित</small><input type="number" min="1" name="usage_limit" /></label>
            <label className="field">आख़िरी तारीख़ <small>खाली = हमेशा</small><input type="date" name="expires_on" /></label>
          </div>
          <label className="field">ऐप में दिखने वाली लाइन <small>वैकल्पिक</small><input name="description" maxLength={160} placeholder="जैसे: नए छात्रों के लिए" /></label>
          <button className="btn btn-primary" type="submit"><Icon d={I.plus} color="#fff" />कूपन बनाएँ</button>
        </form>
        <div className="col-main stack">
          <h2 style={{ fontSize: 16 }}>सभी कूपन ({rows.length})</h2>
          {rows.length === 0 && <div className="card empty">अभी कोई कूपन नहीं</div>}
          <div className="card table-wrap" style={{ padding: 0 }}>
            <table className="table">
              <thead><tr><th>कोड</th><th>छूट</th><th>शर्तें</th><th>इस्तेमाल</th><th>स्थिति</th><th></th></tr></thead>
              <tbody>
                {rows.map((c) => {
                  const exhausted = c.usage_limit != null && Number(c.used_count) >= Number(c.usage_limit);
                  const live = !!c.is_active && !c.expired && !exhausted;
                  return (
                    <tr key={c.id}>
                      <td><b style={{ letterSpacing: 1 }}>{c.code}</b>{c.description && <div className="muted small">{c.description}</div>}</td>
                      <td>{label(c)}{c.max_discount != null && <div className="muted small">अधिकतम ₹{Number(c.max_discount)}</div>}</td>
                      <td className="small">{Number(c.min_amount) > 0 ? `₹${Number(c.min_amount)}+ ` : ''}{c.exp_txt ? `· ${c.exp_txt} तक` : '· बिना अंतिम तारीख़'}</td>
                      <td>{c.used_count}{c.usage_limit != null ? ` / ${c.usage_limit}` : ''}</td>
                      <td><span className={`badge ${live ? 'badge-green' : ''}`}>{live ? 'चालू (ऐप में दिख रहा)' : c.expired ? 'खत्म' : exhausted ? 'सीमा पूरी' : 'बंद'}</span></td>
                      <td>
                        <span className="row" style={{ gap: 6 }}>
                          <form action={toggleCoupon} className="inline-form"><input type="hidden" name="id" value={c.id} /><button className="btn btn-sm" type="submit">{c.is_active ? 'बंद करें' : 'चालू करें'}</button></form>
                          <form action={deleteCoupon} className="inline-form"><input type="hidden" name="id" value={c.id} /><ConfirmButton className="icon-btn" message="यह कूपन हटाएँ?"><Icon d={I.trash} size={16} color="#B42318" /></ConfirmButton></form>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
