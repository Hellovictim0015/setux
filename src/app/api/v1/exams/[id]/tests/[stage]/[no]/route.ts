import { handler, ok, requireUser, toId } from '@/lib/api';
import { asStage } from '@/lib/exam';
import { paperForTaking } from '@/lib/paper';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string; stage: string; no: string }> };

// Questions of mock test N (no answers). stage = single | pre | mains
export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const p = await params;
  return ok(await paperForTaking({ kind: 'mock', examId: toId(p.id), stage: asStage(p.stage), testNo: toId(p.no) }, user));
});
