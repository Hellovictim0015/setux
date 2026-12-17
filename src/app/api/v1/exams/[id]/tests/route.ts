import { getAuthUser, handler, ok, toId, ApiError } from '@/lib/api';
import { asStage, examTestsPage } from '@/lib/exam';
import { pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// GET /api/v1/exams/:id/tests?stage=single|pre|mains&page=2&limit=10  -> { items, page, limit, total, has_more }
export const GET = handler(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getAuthUser(req);
  const pg = pageParams(req, 10, 50);
  const stage = asStage(new URL(req.url).searchParams.get('stage'));
  const r = await examTestsPage(toId((await params).id), user?.id ?? null, stage, pg);
  if (!r) throw new ApiError('परीक्षा नहीं मिली', 404);
  return ok({ ...r, page: pg.page, limit: pg.limit });
});
