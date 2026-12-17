import { handler, ok, readJson, requireUser, toId } from '@/lib/api';
import { asStage } from '@/lib/exam';
import { submitPaper } from '@/lib/paper';

type Ctx = { params: Promise<{ id: string; stage: string; no: string }> };

// Body: { answers: { "<questionId>": "A" }, time_taken_sec }
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const p = await params;
  const b = await readJson<{ answers?: Record<string, string>; time_taken_sec?: number }>(req);
  return ok(await submitPaper({ kind: 'mock', examId: toId(p.id), stage: asStage(p.stage), testNo: toId(p.no) }, user, b.answers || {}, b.time_taken_sec || 0));
});
