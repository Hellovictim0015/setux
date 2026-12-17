import { handler, ok } from '@/lib/api';
import { query } from '@/lib/db';
import { pageOf, pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// GET /api/v1/categories?page=1&limit=50  -> { items, page, limit, has_more }
export const GET = handler(async (req) => {
  const pg = pageParams(req, 50, 100);
  const rows = await query(
    `SELECT c.id, c.name, c.image, c.color, (SELECT COUNT(*) FROM exams e WHERE e.category_id = c.id AND e.is_published = 1) AS exam_count
     FROM categories c WHERE c.is_active = 1 ORDER BY c.home_order ASC, c.name ASC LIMIT ? OFFSET ?`,
    [pg.fetch, pg.offset],
  );
  return ok(pageOf(rows, pg));
});
