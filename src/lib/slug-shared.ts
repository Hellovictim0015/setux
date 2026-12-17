// Works in the browser and on the server: turns a title (Hindi or English) into a URL slug.

const IND: Record<string, string> = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॅ': 'e', 'ॉ': 'o',
  'ं': 'n', 'ँ': 'n', 'ः': 'h',
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'ळ': 'l', 'क्ष': 'ksh', 'ज्ञ': 'gya', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'ज़': 'z', 'क़': 'q',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};
const MATRA = /[\u093E-\u094C\u0949\u0945]/;
const isCons = (c: string) => c >= '\u0915' && c <= '\u0939';
const isDev = (c: string) => c >= '\u0900' && c <= '\u097F';
const KSH = '\uE000', GYA = '\uE001'; // conjuncts handled as one unit

/** Devanagari → Latin, e.g. "रेलवे" → "relave". Other characters pass through unchanged. */
export function transliterate(input: string): string {
  const chars = [...input.normalize('NFC').replace(/क्ष/g, KSH).replace(/ज्ञ/g, GYA)];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === KSH || ch === GYA || isCons(ch)) {
      let base = ch === KSH ? 'ksh' : ch === GYA ? 'gy' : IND[ch];
      if (chars[i + 1] === '\u093C') { base = IND[ch + '\u093C'] ?? base; i++; } // nukta (ज़, फ़ …)
      out += base;
      const next = chars[i + 1];
      if (next === '\u094D') { i++; continue; } // halant: no vowel
      if (next !== undefined && MATRA.test(next)) continue; // the matra supplies the vowel
      if (next !== undefined && isDev(next)) out += 'a'; // inherent "a" (dropped at the end of a word)
      continue;
    }
    out += IND[ch] ?? (ch === '\u094D' || ch === '\u093C' ? '' : ch);
  }
  return out;
}

export function toSlug(text: string, fallback = ''): string {
  const s = transliterate(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return s || fallback;
}
