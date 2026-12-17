import { handler, ok, requireUser } from '@/lib/api';
import { query } from '@/lib/db';
import { pageOf, pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// GET /api/v1/attempts?page=1&limit=20  -> { items, page, limit, has_more }  (newest first)
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const pg = pageParams(req, 20, 50);
  const rows = await query(
    `SELECT a.id, a.exam_id, e.title AS exam_title, e.image AS exam_image, a.kind, a.stage, a.test_no, a.paper_id,
            p.year AS pyq_year, p.shift AS pyq_shift, m.title AS mock_title,
            a.total_questions, a.correct, a.wrong, a.skipped, a.score, a.max_score, a.time_taken_sec, a.created_at
     FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN pyq_papers p ON p.id = a.paper_id
     LEFT JOIN mock_tests m ON a.kind = 'mock' AND m.id = a.test_no AND m.exam_id = a.exam_id AND m.stage = a.stage
     WHERE a.user_id = ? ORDER BY a.id DESC LIMIT ? OFFSET ?`,
    [user.id, pg.fetch, pg.offset],
  );
  return ok(pageOf(rows, pg));
});
