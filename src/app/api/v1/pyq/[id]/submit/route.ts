import { handler, ok, readJson, requireUser, toId } from '@/lib/api';
import { submitPaper } from '@/lib/paper';

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const b = await readJson<{ answers?: Record<string, string>; time_taken_sec?: number }>(req);
  return ok(await submitPaper({ kind: 'pyq', paperId: toId((await params).id) }, user, b.answers || {}, b.time_taken_sec || 0));
});
