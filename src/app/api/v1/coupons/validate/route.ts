import { ApiError, handler, ok, readJson, requireUser, toId } from '@/lib/api';
import { queryOne } from '@/lib/db';
import { applyCoupon } from '@/lib/coupon';

// Body: { exam_id, code } → { code, discount, final }
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const b = await readJson<{ exam_id?: number; code?: string }>(req);
  const exam = await queryOne<{ price: number }>('SELECT price FROM exams WHERE id = ? AND is_published = 1', [toId(b.exam_id)]);
  if (!exam) throw new ApiError('परीक्षा नहीं मिली', 404);
  return ok(await applyCoupon(b.code, Number(exam.price), user.id));
});
