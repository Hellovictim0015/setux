import { ApiError, handler, ok, readJson, requireUser } from '@/lib/api';
import { execute } from '@/lib/db';

// Body: { prep_exam } — "which exam are you preparing for" (free text, asked in the app)
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const b = await readJson<{ prep_exam?: string }>(req);
  const v = String(b.prep_exam ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!v) throw new ApiError('परीक्षा का नाम लिखें');
  await execute('UPDATE users SET prep_exam = ? WHERE id = ?', [v, user.id]);
  return ok({ prep_exam: v });
});
