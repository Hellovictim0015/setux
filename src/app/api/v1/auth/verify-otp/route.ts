import { handler, ok, readJson } from '@/lib/api';
import { verifyOtp } from '@/lib/user-auth';

// body: { phone, otp } -> { token, user, is_new }   (first login creates the account)
export const POST = handler(async (req) => {
  const b = await readJson<{ phone?: string; otp?: string }>(req);
  return ok(await verifyOtp(b.phone, b.otp));
});
