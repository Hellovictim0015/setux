import { handler, ok, requireUser, toId } from '@/lib/api';
import { paperForTaking } from '@/lib/paper';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  return ok(await paperForTaking({ kind: 'pyq', paperId: toId((await params).id) }, user));
});
