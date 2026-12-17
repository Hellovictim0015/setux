import { query, Row } from '@/lib/db';
import { rupee } from '@/lib/format';
import Img from '@/components/Img';
import Icon, { I } from '@/components/Icon';
import { saveHomeSettings } from '../../actions';

// Decide what the app home and website home show, and in which order.
export default async function HomeManage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  const [cats, exams] = await Promise.all([
    query<Row>('SELECT id, name, image, color, is_active, show_on_home, home_order FROM categories ORDER BY home_order ASC, id ASC'),
    query<Row>(`SELECT e.id, e.title, e.image, e.banner_image, e.price, e.is_published, e.show_on_home, e.home_order, e.is_featured, e.featured_order, e.featured_tag, c.name AS category_name
                FROM exams e LEFT JOIN categories c ON c.id = e.category_id
                ORDER BY e.is_featured DESC, e.featured_order ASC, e.show_on_home DESC, e.home_order ASC, e.id DESC`),
  ]);
  return (
    <form action={saveHomeSettings} className="stack" style={{ gap: 20 }}>
      <div className="page-head">
        <div><div className="crumbs">एडमिन › होम पेज मैनेजमेंट</div><h1>ऐप का होम पेज</h1><span className="muted small">तय करें कि ऐप और वेबसाइट के होम पर क्या और किस क्रम में दिखे</span></div>
        <button className="btn btn-primary" type="submit"><Icon d={I.check} color="#fff" />सेव करें</button>
      </div>
      {sp.saved && <div className="alert alert-ok">होम पेज सेव हो गया — ऐप में अगली बार खोलने पर नया क्रम दिखेगा।</div>}
      <div className="alert alert-info">क्रम: छोटा नंबर पहले दिखेगा। सिर्फ़ <b>प्रकाशित</b> परीक्षाएँ ऐप में दिखती हैं।</div>

      <div className="card">
        <div className="card-head"><div><h2 style={{ margin: 0 }}>1. ऊपर के बैनर</h2><span className="muted small">ट्रेंडिंग / नया / लोकप्रिय — बड़े रंगीन कार्ड</span></div></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>बैनर इमेज</th><th>परीक्षा</th><th>बैनर में</th><th>बैनर क्रम</th><th>टैग</th></tr></thead>
            <tbody>
              {exams.map((e) => (
                <tr key={e.id}>
                  <td>{e.banner_image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={e.banner_image} alt={e.title} style={{ width: 120, height: 60, objectFit: 'cover', borderRadius: 10, border: '1px solid #E3E8E4' }} />
                    : <span className="badge" title="परीक्षा संपादित करके बैनर इमेज जोड़ें">बैनर इमेज नहीं</span>}</td>
                  <td className="wrap"><b>{e.title}</b><div className="muted small">{e.category_name ?? '—'} · {Number(e.price) > 0 ? rupee(e.price) : 'मुफ़्त'} {!e.is_published && <span className="badge">ड्राफ़्ट</span>}</div></td>
                  <td><label className="check"><input type="checkbox" name={`exam_featured_${e.id}`} defaultChecked={!!e.is_featured} aria-label="बैनर में दिखाएँ" /></label></td>
                  <td><input type="number" name={`exam_forder_${e.id}`} defaultValue={e.featured_order} aria-label="बैनर क्रम" /></td>
                  <td>
                    <input type="text" list="tags" name={`exam_tag_${e.id}`} defaultValue={e.featured_tag ?? ''} placeholder="ट्रेंडिंग" aria-label="टैग" />
                  </td>
                </tr>
              ))}
              {exams.length === 0 && <tr><td colSpan={5} className="empty">अभी कोई परीक्षा नहीं</td></tr>}
            </tbody>
          </table>
          <datalist id="tags"><option value="ट्रेंडिंग" /><option value="नया" /><option value="लोकप्रिय" /></datalist>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><div><h2 style={{ margin: 0 }}>2. श्रेणियाँ</h2><span className="muted small">होम पर दिखाएँ/छिपाएँ और क्रम</span></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
          {cats.map((c) => (
            <div key={c.id} className="row" style={{ border: '1px solid #E3E8E4', borderRadius: 14, padding: '10px 12px', gap: 10 }}>
              <Img src={c.image} label={c.name} color={c.color} className="thumb" />
              <span style={{ flex: 1, fontWeight: 500 }}>{c.name}{!c.is_active && <span className="badge" style={{ marginLeft: 6 }}>बंद</span>}</span>
              <input className="input" style={{ width: 70, minHeight: 36 }} type="number" name={`cat_order_${c.id}`} defaultValue={c.home_order} aria-label={`${c.name} का क्रम`} />
              <label className="check"><input type="checkbox" name={`cat_show_${c.id}`} defaultChecked={!!c.show_on_home} aria-label={`${c.name} होम पर दिखाएँ`} /></label>
            </div>
          ))}
          {cats.length === 0 && <div className="empty">अभी कोई श्रेणी नहीं</div>}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><div><h2 style={{ margin: 0 }}>3. नवीनतम / लोकप्रिय परीक्षाएँ</h2><span className="muted small">कौन-सी परीक्षाएँ होम की 2-कॉलम सूची में दिखानी हैं</span></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
          {exams.map((e) => (
            <label key={e.id} style={{ border: '1px solid #E3E8E4', borderRadius: 16, overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer', background: '#fff' }}>
              <span style={{ height: 92, background: '#E7F6EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.image ? <img src={e.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon d={I.img} color="#2F8F46" size={24} />}
              </span>
              <span style={{ padding: '8px 10px', fontSize: 12.5, fontWeight: 600, lineHeight: 1.35, flex: 1 }}>{e.title}</span>
              <span className="row" style={{ padding: '0 10px 10px', justifyContent: 'space-between' }}>
                <span className="check small"><input type="checkbox" name={`exam_home_${e.id}`} defaultChecked={!!e.show_on_home} /> होम पर</span>
                <input className="input" style={{ width: 64, minHeight: 32, padding: '2px 8px' }} type="number" name={`exam_order_${e.id}`} defaultValue={e.home_order} aria-label="क्रम" />
              </span>
            </label>
          ))}
        </div>
      </div>
      <div><button className="btn btn-primary btn-lg" type="submit">होम पेज सेव करें</button></div>
    </form>
  );
}
