import { ApiError, getAuthUser, handler, ok, toId } from '@/lib/api';
import { examDetail } from '@/lib/exam';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

// Exam + stages (Pre/Mains or single) with syllabus subjects, mock tests and PYQ papers. Login optional.
export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await getAuthUser(req);
  const d = await examDetail(toId((await params).id), user?.id ?? null);
  if (!d) throw new ApiError('परीक्षा नहीं मिली', 404);
  return ok(d);
});
