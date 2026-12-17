'use client';

import { useEffect, useRef, useState } from 'react';
import { toSlug } from '@/lib/slug-shared';

type Status = { kind: 'idle' | 'checking' | 'free' | 'taken' | 'reserved' | 'error'; slug?: string; owner?: string };

// URL slug input with: auto-generate from the exam name, live "is it free?" check, and a manual check button.
export default function SlugField({ initial, examId, titleName = 'title' }: { initial: string; examId?: number; titleName?: string }) {
  const [val, setVal] = useState(initial);
  const [st, setSt] = useState<Status>({ kind: 'idle' });
  const wrap = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  async function check(v: string) {
    const clean = toSlug(v);
    if (!clean) return setSt({ kind: 'idle' });
    const n = ++seq.current;
    setSt({ kind: 'checking' });
    try {
      const r = await fetch(`/api/admin/slug-check?slug=${encodeURIComponent(clean)}&exam_id=${examId ?? 0}`, { cache: 'no-store' });
      const j = await r.json();
      if (n !== seq.current) return; // a newer check is running
      if (!j.ok) return setSt({ kind: 'error' });
      setSt({ kind: j.status === 'free' ? 'free' : j.status === 'taken' ? 'taken' : j.status === 'reserved' ? 'reserved' : 'idle', slug: j.slug, owner: j.owner });
    } catch {
      if (n === seq.current) setSt({ kind: 'error' });
    }
  }

  // live check while typing (400 ms after the last keystroke)
  useEffect(() => {
    if (!val.trim()) { setSt({ kind: 'idle' }); return; }
    const t = setTimeout(() => check(val), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [val]);

  function auto() {
    const title = (wrap.current?.closest('form')?.elements.namedItem(titleName) as HTMLInputElement | null)?.value ?? '';
    const s = toSlug(title);
    if (!s) return setSt({ kind: 'error', owner: 'पहले परीक्षा का नाम लिखें' });
    setVal(s);
  }

  const msg =
    st.kind === 'checking' ? ['जाँच हो रही है…', '#5E6A62'] :
    st.kind === 'free' ? [`✔ उपलब्ध है — /exams/${st.slug}`, '#2F8F46'] :
    st.kind === 'taken' ? [`✖ पहले से इस्तेमाल में है${st.owner ? ` (“${st.owner}”)` : ''} — कोई दूसरा नाम चुनें`, '#B42318'] :
    st.kind === 'reserved' ? ['✖ यह नाम सिस्टम के लिए रिज़र्व है', '#B42318'] :
    st.kind === 'error' ? [st.owner || 'जाँच नहीं हो पाई — दोबारा कोशिश करें', '#B42318'] : null;

  return (
    <div className="field" ref={wrap}>
      <span>वेबसाइट URL (slug) <small>SEO के लिए, जैसे ssc-cgl-2026-mock-test · खाली छोड़ें तो नाम से अपने-आप बनेगा</small></span>
      <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
        <input name="slug" value={val} onChange={(e) => setVal(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="ssc-cgl-2026-mock-test-series" pattern="[a-z0-9\\-]*" autoComplete="off" spellCheck={false} style={{ flex: 1, minWidth: 0 }} />
        <button type="button" className="btn btn-sm" onClick={auto}>ऑटो जनरेट</button>
        <button type="button" className="btn btn-sm" onClick={() => check(val)} disabled={!val.trim()}>चेक करें</button>
      </div>
      {msg && <span className="small" role="status" style={{ color: msg[1], fontWeight: 600 }}>{msg[0]}</span>}
    </div>
  );
}
