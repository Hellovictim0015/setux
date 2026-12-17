import { NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-session';
import { queryOne, Row } from '@/lib/db';
import { toSlug } from '@/lib/slug-shared';

export const dynamic = 'force-dynamic';

const RESERVED = new Set(['new', 'edit', 'admin', 'api', 'category']);

// GET /api/admin/slug-check?slug=ssc-cgl&exam_id=4  → is this URL slug free? (exam_id = the exam being edited, so it can keep its own slug)
export async function GET(req: Request) {
  if (!(await getAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const url = new URL(req.url);
  const raw = (url.searchParams.get('slug') || '').trim();
  const examId = Number(url.searchParams.get('exam_id') || 0);
  const slug = toSlug(raw);
  if (!slug) return NextResponse.json({ ok: true, slug: '', status: 'empty' });
  if (RESERVED.has(slug)) return NextResponse.json({ ok: true, slug, status: 'reserved' });
  const hit = await queryOne<Row>('SELECT id, title FROM exams WHERE slug = ? AND id <> ?', [slug, examId]);
  return NextResponse.json(hit ? { ok: true, slug, status: 'taken', owner: hit.title } : { ok: true, slug, status: 'free' });
}
