import { handler, ok, requireUser } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return ok({ user });
});
