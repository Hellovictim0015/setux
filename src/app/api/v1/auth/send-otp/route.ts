import { handler, ok, readJson } from '@/lib/api';
import { requestOtp } from '@/lib/user-auth';

// body: { phone } -> OTP goes to that number on WhatsApp
export const POST = handler(async (req) => {
  const b = await readJson<{ phone?: string }>(req);
  return ok(await requestOtp(b.phone));
});
