import { handler, ok, requireUser } from '@/lib/api';
import { query } from '@/lib/db';
import { EXAM_CARD_SELECT } from '@/lib/exam';
import { pageOf, pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// Exams the user bought, with how many tests they attempted.  GET /api/v1/my/exams?page=1&limit=20 -> { items, page, limit, has_more }
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const pg = pageParams(req, 20, 50);
  const rows = await query(
    EXAM_CARD_SELECT.replace('SELECT e.id,', `SELECT en.created_at AS enrolled_at,
        (SELECT COUNT(DISTINCT CONCAT(a.kind, a.stage, IFNULL(a.test_no, ''), IFNULL(a.paper_id, ''))) FROM attempts a WHERE a.user_id = en.user_id AND a.exam_id = e.id) AS attempted,
        (SELECT MAX(a2.id) FROM attempts a2 WHERE a2.user_id = en.user_id AND a2.exam_id = e.id) AS last_attempt_id,
        e.id,`).replace('FROM exams e', 'FROM enrollments en JOIN exams e ON e.id = en.exam_id') + ' WHERE en.user_id = ? ORDER BY en.id DESC LIMIT ? OFFSET ?',
    [user.id, pg.fetch, pg.offset],
  );
  return ok(pageOf(rows, pg));
});
