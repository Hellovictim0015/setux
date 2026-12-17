import sanitizeHtml from 'sanitize-html';

/**
 * Rich question text. Stored as a small, safe HTML subset:
 *   h1 h2 h3 p br b strong i em u ul ol li sub sup span[style=color] span[data-math=<LaTeX>]
 * Old plain-text questions keep working: no tags -> shown as plain text.
 */
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** "$x^2$" / "$$..$$" inside text -> <span data-math="x^2"></span> */
function mathify(t: string) {
  const attr = (tex: string) => tex.trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return t
    .replace(/\$\$([^$]+?)\$\$/g, (_m, tex) => `<span data-math="${attr(tex)}"></span>`)
    .replace(/\$([^$\n]+?)\$/g, (_m, tex) => `<span data-math="${attr(tex)}"></span>`);
}

const COLOR = /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/;

export function stripHtml(s: unknown) {
  return String(s ?? '')
    .replace(/<span[^>]*data-math="([^"]*)"[^>]*>.*?<\/span>/g, ' $1 ')
    .replace(/<\/(p|h1|h2|h3|li)>/g, ' ')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sanitise editor output (or imported text). Returns '' when there is nothing visible. */
export function cleanRich(input: unknown): string {
  let t = String(input ?? '').trim();
  if (!t) return '';
  if (!t.includes('<') && !t.includes('$')) return t; // plain text, unchanged
  if (!t.includes('<')) t = mathify(esc(t)).replace(/\r?\n/g, '<br>'); // plain text with $formula$
  const out = sanitizeHtml(t, {
    allowedTags: ['h1', 'h2', 'h3', 'p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'sub', 'sup', 'span'],
    allowedAttributes: { span: ['data-math', 'style'] },
    allowedStyles: { span: { color: [COLOR] } },
    transformTags: {
      font: (_tag, attribs) => {
        const a: Record<string, string> = {};
        if (attribs.color && COLOR.test(attribs.color)) a.style = `color:${attribs.color}`;
        return { tagName: 'span', attribs: a };
      },
    },
    exclusiveFilter: (f) => f.tag === 'span' && !f.attribs['data-math'] && !f.attribs.style && !f.text.trim(),
  }).trim();
  if (!out.includes('data-math') && !stripHtml(out)) return '';
  // plain text wrapped in a lone <p> by the editor -> store as plain text
  const lone = out.match(/^<p>([^<]*)<\/p>$/);
  return lone ? stripHtml(lone[1]) : out;
}
