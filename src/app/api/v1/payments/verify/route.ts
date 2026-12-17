import { ApiError, handler, ok, readJson, requireUser } from '@/lib/api';
import { execute, queryOne } from '@/lib/db';
import { markOrderPaid, verifyPaymentSignature } from '@/lib/razorpay';

type Body = { razorpay_order_id?: string; razorpay_payment_id?: string; razorpay_signature?: string };

// Called by the app after Razorpay checkout succeeds.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const b = await readJson<Body>(req);
  if (!b.razorpay_order_id || !b.razorpay_payment_id || !b.razorpay_signature) {
    throw new ApiError('भुगतान की जानकारी अधूरी है');
  }

  const order = await queryOne<{ id: number; user_id: number; exam_id: number }>(
    'SELECT id, user_id, exam_id FROM orders WHERE razorpay_order_id = ?',
    [b.razorpay_order_id],
  );
  if (!order || order.user_id !== user.id) throw new ApiError('ऑर्डर नहीं मिला', 404);

  if (!(await verifyPaymentSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature))) {
    await execute("UPDATE orders SET status = 'failed' WHERE id = ? AND status <> 'paid'", [order.id]);
    throw new ApiError('भुगतान की पुष्टि नहीं हो सकी', 400);
  }

  await markOrderPaid(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature);
  return ok({ enrolled: true, exam_id: order.exam_id });
});
