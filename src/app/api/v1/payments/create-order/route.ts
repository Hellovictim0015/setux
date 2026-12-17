import { ApiError, handler, ok, readJson, requireUser, toId } from '@/lib/api';
import { execute, queryOne } from '@/lib/db';
import { isEnrolled } from '@/lib/exam';
import { applyCoupon } from '@/lib/coupon';
import { getRazorpay, getRazorpayKeys } from '@/lib/razorpay';
import { getSettings } from '@/lib/settings';

// Body: { exam_id }. Paid → Razorpay order for checkout. Free (price 0) → enrolls directly.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const b = await readJson<{ exam_id?: number; coupon_code?: string }>(req);
  const examId = toId(b.exam_id);
  const exam = await queryOne<{ id: number; title: string; price: number }>('SELECT id, title, price FROM exams WHERE id = ? AND is_published = 1', [examId]);
  if (!exam) throw new ApiError('परीक्षा नहीं मिली', 404);
  if (await isEnrolled(user.id, examId)) return ok({ already_enrolled: true, free: false });

  const price = Number(exam.price);
  if (price <= 0) {
    await execute('INSERT IGNORE INTO enrollments (user_id, exam_id) VALUES (?, ?)', [user.id, examId]);
    return ok({ free: true, enrolled: true });
  }
  let payable = price, discount = 0, couponCode: string | null = null;
  if (b.coupon_code) {
    const c = await applyCoupon(b.coupon_code, price, user.id);
    payable = c.final; discount = c.discount; couponCode = c.code;
  }
  const amount = Math.round(payable * 100);
  let order: { id: string };
  try {
    order = await (await getRazorpay()).orders.create({
      amount, currency: 'INR', receipt: `u${user.id}_e${examId}_${Date.now()}`.slice(0, 40),
      notes: { user_id: String(user.id), exam_id: String(examId) },
    });
  } catch (e) {
    console.error('Razorpay order error', e);
    throw new ApiError('पेमेंट गेटवे में दिक्कत — थोड़ी देर में फिर कोशिश करें', 502);
  }
  await execute('INSERT INTO orders (user_id, exam_id, amount, coupon_code, discount, razorpay_order_id) VALUES (?, ?, ?, ?, ?, ?)', [user.id, examId, payable, couponCode, discount, order.id]);
  const s = await getSettings();
  return ok({
    free: false, key_id: (await getRazorpayKeys()).key_id, order_id: order.id, amount, currency: 'INR',
    name: s.app_name, description: exam.title, user: { name: user.name, email: user.email, phone: user.phone },
  });
});
