import Link from 'next/link';
import { notFound } from 'next/navigation';
import { queryOne, Row } from '@/lib/db';
import Img from '@/components/Img';
import { updateCategory } from '../../../actions';

export default async function EditCategory({ params }: { params: Promise<{ id: string }> }) {
  const c = await queryOne<Row>('SELECT * FROM categories WHERE id = ?', [Number((await params).id)]);
  if (!c) notFound();
  return (
    <>
      <div className="page-head"><div><div className="crumbs"><Link href="/admin/categories">श्रेणियाँ</Link> › बदलें</div><h1>{c.name}</h1></div></div>
      <form action={updateCategory} className="card grid-2">
        <input type="hidden" name="id" value={c.id} />
        <label className="field">नाम<input name="name" defaultValue={c.name} required /></label>
        <label className="field">रंग<input type="color" name="color" defaultValue={String(c.color || '#45B058').toLowerCase()} style={{ height: 44, padding: 4 }} /></label>
        <div className="field span-all">आइकन / इमेज
          <div className="row"><Img src={c.image} label={c.name} color={c.color} className="thumb-lg" /><input type="file" name="image" accept="image/*" />{c.image && <label className="check small"><input type="checkbox" name="remove_image" /> इमेज हटाएँ</label>}</div>
        </div>
        <label className="field">होम पर क्रम<input type="number" name="home_order" defaultValue={c.home_order} /></label>
        <div className="row span-all">
          <label className="check"><input type="checkbox" name="is_active" defaultChecked={!!c.is_active} /> चालू</label>
          <label className="check"><input type="checkbox" name="show_on_home" defaultChecked={!!c.show_on_home} /> होम पर दिखाएँ</label>
        </div>
        <div className="row span-all"><button className="btn btn-primary" type="submit">सेव करें</button><Link className="btn" href="/admin/categories">रद्द करें</Link></div>
      </form>
    </>
  );
}
