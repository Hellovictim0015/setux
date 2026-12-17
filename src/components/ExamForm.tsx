import type { Row } from '@/lib/db';
/* eslint-disable @next/next/no-img-element */
import Img from './Img';
import Icon, { I } from './Icon';
import SlugField from './SlugField';

// Create / edit form for an exam: image, name, category, price.
export default function ExamForm({ action, exam, categories, submit }: { action: (fd: FormData) => Promise<void>; exam?: Row | null; categories: Row[]; submit: string }) {
  const e = exam ?? {};
  return (
    <form action={action} className="stack">
      {exam && <input type="hidden" name="id" value={exam.id} />}
      <div className="field">छोटी इमेज / लोगो <small>कार्ड के लिए · PNG / JPG · वर्गाकार या 4:3 (जैसे 600×450) · 5 MB तक</small>
        <div className="row">
          {exam && <Img src={e.image} label={e.title} className="thumb-lg" />}
          <label className="dropzone" style={{ flex: '1 1 220px', minHeight: exam ? 100 : 150 }}><Icon d={I.upload} color="#45B058" size={26} /><span>इमेज अपलोड करें</span><input type="file" name="image" accept="image/*" /></label>
        </div>
        {exam && e.image && <label className="check small"><input type="checkbox" name="remove_image" /> इमेज हटाएँ</label>}
      </div>
      <div className="field">बैनर इमेज <small>लंबी चौड़ी · होम के बैनर और &quot;सभी देखें&quot; सूची के लिए · 2:1 (जैसे 1200×600) · PNG / JPG · 5 MB तक</small>
        <div className="row">
          {exam && e.banner_image && <img src={e.banner_image} alt={e.title} style={{ width: 200, height: 100, objectFit: 'cover', borderRadius: 12, border: '1px solid #E3E8E4' }} />}
          <label className="dropzone" style={{ flex: '1 1 220px', minHeight: exam ? 100 : 150 }}><Icon d={I.upload} color="#45B058" size={26} /><span>बैनर इमेज अपलोड करें</span><input type="file" name="banner_image" accept="image/*" /></label>
        </div>
        {exam && e.banner_image && <label className="check small"><input type="checkbox" name="remove_banner_image" /> बैनर इमेज हटाएँ</label>}
      </div>
      <label className="field">परीक्षा का नाम<input name="title" required defaultValue={e.title ?? ''} placeholder="जैसे: SSC CGL 2026 मॉक टेस्ट सीरीज़" /></label>
      <SlugField initial={e.slug ?? ''} examId={exam?.id} />
      <label className="field">श्रेणी
        <select name="category_id" defaultValue={e.category_id ?? ''}>
          <option value="">— बिना श्रेणी —</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div className="grid-2">
        <label className="field">प्राइस (₹) <small>0 = मुफ़्त</small><input type="number" step="0.01" min="0" name="price" required defaultValue={e.price ?? ''} /></label>
        <label className="field">MRP (₹) <small>कटी हुई कीमत</small><input type="number" step="0.01" min="0" name="mrp" defaultValue={e.mrp ?? ''} /></label>
        <label className="field">भाषा<input name="language" defaultValue={e.language ?? 'हिंदी + English'} /></label>
        <label className="field">कितने मॉक टेस्ट मुफ़्त <small>पहले N टेस्ट</small><input type="number" min="0" name="free_tests" defaultValue={e.free_tests ?? 1} /></label>
      </div>
      <label className="field">छोटा विवरण <small>कार्ड पर एक लाइन</small><input name="short_description" defaultValue={e.short_description ?? ''} maxLength={500} /></label>
      <label className="field">पूरा विवरण<textarea name="description" rows={4} defaultValue={e.description ?? ''} /></label>
      <label className="check"><input type="checkbox" name="is_published" defaultChecked={exam ? !!e.is_published : true} /> ऐप और वेबसाइट में प्रकाशित करें</label>
      <button className="btn btn-primary" type="submit">{submit}</button>
    </form>
  );
}
