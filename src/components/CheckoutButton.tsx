'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type RzpResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: { error?: { description?: string } }) => void) => void } }
}

function loadScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

// Creates a Razorpay order on our server, opens checkout, then verifies the signature on our server.
export default function CheckoutButton({ examId, label, method }: { examId: number; label: string; method?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/v1/payments/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exam_id: examId }) });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      const d = json.data;
      if (d.free || d.already_enrolled) return router.push('/account?enrolled=1');
      if (!(await loadScript()) || !window.Razorpay) throw new Error('Razorpay लोड नहीं हुआ — इंटरनेट जाँचें');
      const rzp = new window.Razorpay({
        key: d.key_id, amount: d.amount, currency: d.currency, order_id: d.order_id, name: d.name, description: d.description,
        prefill: { name: d.user?.name, email: d.user?.email ?? '', contact: d.user?.phone, method: method || undefined },
        theme: { color: '#45B058' },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (r: RzpResponse) => {
          const v = await fetch('/api/v1/payments/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r) });
          const vj = await v.json();
          if (vj.success) router.push('/account?enrolled=1');
          else { setMsg(vj.message || 'भुगतान की पुष्टि नहीं हुई'); setBusy(false); }
        },
      });
      rzp.on('payment.failed', (r) => { setMsg(r.error?.description || 'भुगतान पूरा नहीं हुआ'); setBusy(false); });
      rzp.open();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'कुछ गलत हुआ');
      setBusy(false);
    }
  }

  return (
    <>
      {msg && <div className="alert alert-err">{msg}</div>}
      <button type="button" className="btn btn-primary btn-lg" onClick={pay} disabled={busy}>{busy ? 'कृपया रुकें…' : label}</button>
    </>
  );
}
