import Razorpay from 'razorpay';
import crypto from 'crypto';
import { execute, query, queryOne } from './db';
import { unseal } from './secret-box';

/** Keys saved in Admin > Settings win; the .env values are only a fallback. */
export async function getRazorpayKeys() {
  const rows = await query<{ key: string; value: string | null }>("SELECT `key`, `value` FROM settings WHERE `key` IN ('razorpay_key_id', 'razorpay_key_secret')").catch(() => []);
  const m = new Map(rows.map((r) => [r.key, r.value ?? '']));
  return {
    key_id: (m.get('razorpay_key_id') || process.env.RAZORPAY_KEY_ID || '').trim(),
    key_secret: unseal(m.get('razorpay_key_secret')) || process.env.RAZORPAY_KEY_SECRET || '',
  };
}

export async function getRazorpay() {
  const { key_id, key_secret } = await getRazorpayKeys();
  if (!key_id || !key_secret) throw new Error('Razorpay keys are not configured');
  return new Razorpay({ key_id, key_secret });
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export async function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const expected = crypto
    .createHmac('sha256', (await getRazorpayKeys()).key_secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqual(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

// Marks an order paid and enrolls the user. Safe to call more than once.
export async function markOrderPaid(razorpayOrderId: string, paymentId: string, signature: string | null) {
  const order = await queryOne<{ id: number; user_id: number; exam_id: number; status: string; coupon_code: string | null }>(
    'SELECT id, user_id, exam_id, status, coupon_code FROM orders WHERE razorpay_order_id = ?',
    [razorpayOrderId],
  );
  if (!order) return null;
  if (order.status !== 'paid') {
    const r = await execute(
      "UPDATE orders SET status = 'paid', razorpay_payment_id = ?, razorpay_signature = COALESCE(?, razorpay_signature), paid_at = NOW() WHERE id = ? AND status <> 'paid'",
      [paymentId, signature, order.id],
    );
    // count the coupon use once, by whichever of verify / webhook marks the order paid first
    if (r.affectedRows > 0 && order.coupon_code) await execute('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?', [order.coupon_code]);
  }
  await execute('INSERT IGNORE INTO enrollments (user_id, exam_id, order_id) VALUES (?, ?, ?)', [
    order.user_id,
    order.exam_id,
    order.id,
  ]);
  return order;
}
