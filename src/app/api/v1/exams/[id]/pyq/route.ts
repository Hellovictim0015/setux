import { getAuthUser, handler, ok, toId, ApiError } from '@/lib/api';
import { examPyqPage } from '@/lib/exam';
import { pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// GET /api/v1/exams/:id/pyq?page=2&limit=10  -> { items, page, limit, has_more }
export const GET = handler(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getAuthUser(req);
  const pg = pageParams(req, 10, 50);
  const r = await examPyqPage(toId((await params).id), user?.id ?? null, pg);
  if (!r) throw new ApiError('परीक्षा नहीं मिली', 404);
  return ok({ ...r, page: pg.page, limit: pg.limit });
});
