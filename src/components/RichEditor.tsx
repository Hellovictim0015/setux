'use client';

import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const COLORS = ['#111111', '#C0392B', '#2F8F46', '#1F6FEB', '#D97706', '#7C3AED'];

function toEditorHtml(v: string) {
  if (!v) return '';
  if (v.includes('<')) return v;
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>');
}

function renderMath(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-math]').forEach((el) => {
    el.setAttribute('contenteditable', 'false');
    el.classList.add('math-chip');
    try {
      katex.render(el.getAttribute('data-math') || '', el, { throwOnError: false });
    } catch {
      el.textContent = el.getAttribute('data-math') || '';
    }
  });
}

/** Rich text field: headings, bold/italic/underline, colour, bullet list, formulas. Submits HTML in a hidden input. */
export default function RichEditor({ name, defaultValue = '', placeholder = '', minHeight = 90 }: { name: string; defaultValue?: string; placeholder?: string; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);
  const editing = useRef<HTMLElement | null>(null);
  const [html, setHtml] = useState(defaultValue);
  const [panel, setPanel] = useState(false);
  const [tex, setTex] = useState('');
  const [prev, setPrev] = useState('');

  const serialize = () => {
    const root = ref.current;
    if (!root) return;
    const c = root.cloneNode(true) as HTMLElement;
    c.querySelectorAll('[data-math]').forEach((el) => {
      el.innerHTML = '';
      el.removeAttribute('contenteditable');
      el.removeAttribute('class');
    });
    const out = c.innerHTML;
    const empty = !c.textContent?.replace(/\u00a0/g, '').trim() && !c.querySelector('[data-math]');
    root.classList.toggle('is-empty', empty);
    setHtml(empty ? '' : out);
  };

  useEffect(() => {
    const r = ref.current;
    if (!r) return;
    r.innerHTML = toEditorHtml(defaultValue) || '<p><br></p>';
    renderMath(r);
    document.execCommand('defaultParagraphSeparator', false, 'p');
    serialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      setPrev(tex.trim() ? katex.renderToString(tex, { throwOnError: false }) : '');
    } catch {
      setPrev('');
    }
  }, [tex]);

  const remember = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange();
  };
  const restore = () => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (sel && saved.current) {
      sel.removeAllRanges();
      sel.addRange(saved.current);
    }
  };
  const cmd = (c: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand('styleWithCSS', false, c === 'foreColor' ? 'true' : 'false');
    document.execCommand(c, false, arg);
    serialize();
  };
  const block = (tag: string) => {
    ref.current?.focus();
    const cur = String(document.queryCommandValue('formatBlock') || '').toLowerCase();
    document.execCommand('formatBlock', false, cur === tag ? 'p' : tag);
    serialize();
  };

  const openFormula = (el: HTMLElement | null) => {
    remember();
    editing.current = el;
    setTex(el?.getAttribute('data-math') || '');
    setPanel(true);
  };
  const applyFormula = () => {
    const t = tex.trim();
    setPanel(false);
    if (!t) {
      editing.current?.remove();
    } else if (editing.current) {
      editing.current.setAttribute('data-math', t);
      renderMath(editing.current.parentElement ?? ref.current!);
    } else {
      restore();
      const span = document.createElement('span');
      span.setAttribute('data-math', t);
      const sel = window.getSelection();
      if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(span);
        range.setStartAfter(span);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        ref.current?.appendChild(span);
      }
      renderMath(ref.current!);
      span.after(document.createTextNode(' '));
    }
    editing.current = null;
    serialize();
  };

  const btn = (label: React.ReactNode, title: string, on: () => void, extra?: React.CSSProperties) => (
    <button type="button" title={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); on(); }} style={{ minWidth: 30, height: 30, padding: '0 8px', borderRadius: 8, border: '1px solid #E3E8E4', background: '#fff', cursor: 'pointer', fontSize: 13, ...extra }}>{label}</button>
  );

  return (
    <div style={{ border: '1.5px solid #D7DED9', borderRadius: 14, background: '#fff', overflow: 'hidden', fontWeight: 400 }}>
      <input type="hidden" name={name} value={html} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, padding: 7, background: '#F7FAF8', borderBottom: '1px solid #E3E8E4', alignItems: 'center' }}>
        {btn('H1', 'बड़ा हेडिंग', () => block('h1'), { fontWeight: 800 })}
        {btn('H2', 'छोटा हेडिंग', () => block('h2'), { fontWeight: 700 })}
        {btn('B', 'बोल्ड', () => cmd('bold'), { fontWeight: 800 })}
        {btn('I', 'इटैलिक', () => cmd('italic'), { fontStyle: 'italic' })}
        {btn('U', 'अंडरलाइन', () => cmd('underline'), { textDecoration: 'underline' })}
        {btn('• सूची', 'बुलेट लिस्ट', () => cmd('insertUnorderedList'))}
        {btn('1. सूची', 'नंबर लिस्ट', () => cmd('insertOrderedList'))}
        {btn('x²', 'सुपरस्क्रिप्ट', () => cmd('superscript'))}
        {btn('x₂', 'सबस्क्रिप्ट', () => cmd('subscript'))}
        <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 4 }} title="रंग">
          {COLORS.map((c) => (
            <button key={c} type="button" aria-label={`रंग ${c}`} onMouseDown={(e) => { e.preventDefault(); cmd('foreColor', c); }} style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid #fff', boxShadow: '0 0 0 1px #CBD5CE', background: c, cursor: 'pointer', padding: 0 }} />
          ))}
        </span>
        {btn('Σ फ़ॉर्मूला', 'फ़ॉर्मूला जोड़ें', () => openFormula(null), { background: '#E7F6EB', borderColor: '#9FD8AC', fontWeight: 700, marginLeft: 'auto' })}
        {btn('Tx', 'फ़ॉर्मेटिंग हटाएँ', () => cmd('removeFormat'))}
      </div>
      {panel && (
        <div style={{ padding: 10, background: '#F0FAF3', borderBottom: '1px solid #CDE9D5', display: 'grid', gap: 8 }}>
          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
            फ़ॉर्मूला (LaTeX) — जैसे <code>x^2 + y^2 = r^2</code>, <code>\frac{'{a}{b}'}</code>, <code>\sqrt{'{x}'}</code>, <code>\pi r^2</code>
            <input autoFocus value={tex} onChange={(e) => setTex(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyFormula(); } }} style={{ width: '100%', marginTop: 4, padding: '8px 10px', borderRadius: 10, border: '1.5px solid #9FD8AC', fontFamily: 'monospace' }} placeholder="x^2 + y^2 = r^2" />
          </label>
          <div style={{ minHeight: 34, padding: '6px 10px', background: '#fff', borderRadius: 10, border: '1px dashed #CDE9D5' }} dangerouslySetInnerHTML={{ __html: prev || '<span style="color:#8A958E;font-size:12px">पूर्वावलोकन यहाँ दिखेगा</span>' }} />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-sm" onClick={() => { setPanel(false); editing.current = null; }}>रद्द करें</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={applyFormula}>{editing.current ? 'फ़ॉर्मूला बदलें' : tex.trim() ? 'डालें' : 'हटाएँ'}</button>
          </div>
        </div>
      )}
      <div
        ref={ref}
        className="rich-body"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={serialize}
        onBlur={() => { remember(); serialize(); }}
        onKeyUp={remember}
        onMouseUp={remember}
        onClick={(e) => {
          const m = (e.target as HTMLElement).closest('[data-math]') as HTMLElement | null;
          if (m) openFormula(m);
        }}
        style={{ minHeight, padding: '10px 12px', outline: 'none', lineHeight: 1.55, fontSize: 15, fontWeight: 400 }}
      />
      <style>{`
        .rich-body{position:relative}.rich-body.is-empty::before{content:attr(data-placeholder);color:#9AA59E;pointer-events:none;position:absolute;left:12px;top:10px}
        .rich-body h1{font-size:22px;margin:6px 0}.rich-body h2{font-size:18px;margin:6px 0}
        .rich-body p{margin:4px 0}.rich-body ul,.rich-body ol{margin:4px 0;padding-left:22px}
        .rich-body .math-chip{display:inline-block;padding:0 4px;border-radius:6px;background:#F0FAF3;cursor:pointer}
      `}</style>
    </div>
  );
}
