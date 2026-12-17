import { handler, ok } from '@/lib/api';
import { query } from '@/lib/db';
import { EXAM_CARD_SELECT } from '@/lib/exam';
import { pageOf, pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// GET /api/v1/exams?category=3&q=ssc&page=1&limit=20  -> { exams, page, limit, has_more }
export const GET = handler(async (req) => {
  const url = new URL(req.url);
  const category = Number(url.searchParams.get('category') || 0);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const pg = pageParams(req, 20, 50);
  const where = ['e.is_published = 1'];
  const params: unknown[] = [];
  if (category > 0) { where.push('e.category_id = ?'); params.push(category); }
  if (q) { where.push('(e.title LIKE ? OR c.name LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  params.push(pg.fetch, pg.offset);
  const rows = await query(`${EXAM_CARD_SELECT} WHERE ${where.join(' AND ')} ORDER BY e.home_order ASC, e.id DESC LIMIT ? OFFSET ?`, params);
  const r = pageOf(rows, pg);
  return ok({ exams: r.items, page: r.page, limit: r.limit, has_more: r.has_more });
});
