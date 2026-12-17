import { NextResponse } from 'next/server';
import { execute } from '@/lib/db';
import { markOrderPaid, verifyWebhookSignature } from '@/lib/razorpay';

// Razorpay Dashboard > Webhooks: URL = https://YOUR_DOMAIN/api/v1/payments/webhook
// Events: payment.captured, order.paid, payment.failed
// Backup in case the app closes before calling /verify.
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';
  if (!verifyWebhookSignature(raw, signature)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  try {
    const event = JSON.parse(raw);
    const payment = event?.payload?.payment?.entity;
    if ((event.event === 'payment.captured' || event.event === 'order.paid') && payment?.order_id) {
      await markOrderPaid(payment.order_id, payment.id, null);
    } else if (event.event === 'payment.failed' && payment?.order_id) {
      await execute("UPDATE orders SET status = 'failed' WHERE razorpay_order_id = ? AND status = 'created'", [payment.order_id]);
    }
  } catch (e) {
    console.error('Webhook error', e);
  }
  return NextResponse.json({ ok: true });
}
