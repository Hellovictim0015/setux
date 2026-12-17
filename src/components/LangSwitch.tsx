'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Hindi / English tabs for the MCQ form + the "single language (universal)" switch.
 * It only sets data-lang / data-single on the parent <form>; the fields themselves are
 * always mounted (class l-hi / l-en) so nothing typed is lost when switching tabs.
 */
export default function LangSwitch({ defaultSingle = false }: { defaultSingle?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [single, setSingle] = useState(defaultSingle);

  useEffect(() => {
    const f = holder.current?.closest('form');
    if (!f) return;
    f.dataset.lang = single ? 'hi' : lang;
    f.dataset.single = single ? '1' : '0';
  }, [lang, single]);

  const tab = (k: 'hi' | 'en', label: string, off?: boolean) => (
    <button
      type="button"
      disabled={off}
      onClick={() => setLang(k)}
      style={{ padding: '7px 18px', borderRadius: 999, border: 0, fontWeight: 700, fontSize: 13.5, cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.45 : 1, background: (single ? 'hi' : lang) === k ? '#45B058' : 'transparent', color: (single ? 'hi' : lang) === k ? '#fff' : '#445' }}
    >{label}</button>
  );

  return (
    <div ref={holder} className="stack" style={{ gap: 8, background: '#F4F7F5', border: '1px solid #E3E8E4', borderRadius: 16, padding: 12 }}>
      <div className="row" style={{ gap: 12, alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', background: '#fff', borderRadius: 999, padding: 3, border: '1px solid #E3E8E4' }}>
          {tab('hi', 'हिंदी')}
          {tab('en', 'English', single)}
        </span>
        <label className="check small" style={{ flex: '1 1 260px' }}>
          <input type="checkbox" name="single_lang" checked={single} onChange={(e) => setSingle(e.target.checked)} />
          <span><b>English वेरिएंट बंद करें — सिर्फ़ एक भाषा (यूनिवर्सल)</b></span>
        </label>
      </div>
      <span className="muted small">
        {single
          ? 'यह प्रश्न हर भाषा में एक ही रूप में दिखेगा (जैसे हिंदी विषय का प्रश्न) — ऐप की भाषा बदलने पर भी नहीं बदलेगा।'
          : 'हिंदी और English दोनों भरना ज़रूरी है — प्रश्न, चारों विकल्प और व्याख्या। ऐप में पढ़ने वाला ऊपर के स्विच से भाषा बदल सकेगा।'
}
      </span>
      <style>{`
        form[data-lang="en"] .l-hi{display:none !important}
        form[data-lang="hi"] .l-en,form[data-single="1"] .l-en{display:none !important}
      `}</style>
    </div>
  );
}
