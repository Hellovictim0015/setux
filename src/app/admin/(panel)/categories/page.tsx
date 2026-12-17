import Link from 'next/link';
import { query, Row } from '@/lib/db';
import Img from '@/components/Img';
import Icon, { I } from '@/components/Icon';
import ConfirmButton from '@/components/ConfirmButton';
import { createCategory, deleteCategory } from '../../actions';

const SWATCHES = ['#45B058', '#F5A524', '#1F5FA8', '#E5484D', '#8E5BD6', '#14A3A3'];

export default async function Categories({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const cats = await query<Row>(`SELECT c.*, (SELECT COUNT(*) FROM exams e WHERE e.category_id = c.id) AS exam_count FROM categories c ORDER BY c.home_order ASC, c.id ASC`);
  return (
    <>
      <div className="page-head"><div><div className="crumbs">एडमिन › श्रेणियाँ</div><h1>श्रेणियाँ</h1><span className="muted small">परीक्षाओं के समूह — जैसे SSC, रेलवे, बैंकिंग</span></div></div>
      {sp.saved && <div className="alert alert-ok">सेव हो गया</div>}
      {sp.error && <div className="alert alert-err">श्रेणी का नाम डालें</div>}
      <div className="cols">
        <form action={createCategory} className="card stack col-side">
          <h2 style={{ margin: 0 }}>नई श्रेणी बनाएँ</h2>
          <label className="field">श्रेणी का नाम<input name="name" required placeholder="जैसे: SSC" /></label>
          <div className="field">आइकन / इमेज <small>PNG / JPG · वर्गाकार</small>
            <label className="dropzone" style={{ minHeight: 120 }}><Icon d={I.upload} color="#45B058" size={26} /><span>इमेज अपलोड करें</span><input type="file" name="image" accept="image/*" /></label>
          </div>
          <div className="field">रंग <small>इमेज न हो तो</small>
            <div className="row">{SWATCHES.map((c, i) => <label key={c} style={{ cursor: 'pointer' }}><input type="radio" name="color" value={c} defaultChecked={i === 0} style={{ accentColor: c }} /><span style={{ display: 'inline-block', width: 26, height: 26, borderRadius: 8, background: c, verticalAlign: 'middle', marginLeft: 4 }} /></label>)}</div>
          </div>
          <label className="field">होम पर क्रम<input type="number" name="home_order" defaultValue={cats.length + 1} /></label>
          <label className="check"><input type="checkbox" name="show_on_home" defaultChecked /> ऐप के होम पर दिखाएँ</label>
          <button className="btn btn-primary" type="submit"><Icon d={I.plus} color="#fff" />श्रेणी बनाएँ</button>
        </form>
        <div className="col-main stack">
          <h2 style={{ fontSize: 16 }}>सभी श्रेणियाँ ({cats.length})</h2>
          {cats.length === 0 && <div className="card empty">अभी कोई श्रेणी नहीं</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
            {cats.map((c) => (
              <div key={c.id} className="card stack" style={{ padding: 16, gap: 12 }}>
                <div className="row" style={{ gap: 12 }}>
                  <Img src={c.image} label={c.name} color={c.color} />
                  <span style={{ flex: 1 }}><b>{c.name}</b><div className="muted small">{c.exam_count} परीक्षाएँ · क्रम {c.home_order}</div></span>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className={`badge ${c.show_on_home && c.is_active ? 'badge-green' : ''}`}>{!c.is_active ? 'बंद' : c.show_on_home ? 'होम पर दिखती' : 'होम पर छिपी'}</span>
                  <span className="row" style={{ gap: 6 }}>
                    <Link className="icon-btn" href={`/admin/categories/${c.id}`} aria-label="बदलें"><Icon d={I.edit} size={16} /></Link>
                    <form action={deleteCategory} className="inline-form"><input type="hidden" name="id" value={c.id} /><ConfirmButton className="icon-btn" message="यह श्रेणी हटाएँ? इसकी परीक्षाएँ बिना श्रेणी के रहेंगी।"><Icon d={I.trash} size={16} color="#B42318" /></ConfirmButton></form>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
