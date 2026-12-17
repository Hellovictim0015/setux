import { queryOne } from './db';
import { toSlug } from './slug-shared';

/** Public site address (no trailing slash). Set SITE_URL in .env for production, e.g. https://setux.in */
export const siteUrl = () => (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const absUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${siteUrl()}${path.startsWith('/') ? '' : '/'}${path}`);

/** Latin letters / digits only. Hindi text is transliterated first (रेलवे → relve); `fallback` if nothing is left. */
export function slugify(text: string, fallback = 'item') {
  return toSlug(text, fallback);
}

/** A free slug for this row: the wanted one, or "<wanted>-<id>" when another row already has it. */
export async function uniqueSlug(table: 'exams' | 'categories', wanted: string, rowId: number, fallback: string) {
  const base = slugify(wanted, fallback);
  const dup = await queryOne(`SELECT id FROM ${table} WHERE slug = ? AND id <> ?`, [base, rowId]);
  return dup ? `${base}-${rowId}` : base;
}

export const clip = (s: string | null | undefined, n = 158) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};
