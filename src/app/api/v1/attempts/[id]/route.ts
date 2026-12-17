import { ApiError, handler, ok, requireUser, toId } from '@/lib/api';
import { queryOne, Row } from '@/lib/db';
import { grade, loadQuestions } from '@/lib/exam';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

// Result + section-wise performance + solutions with explanation
export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const a = await queryOne<Row>(
    `SELECT a.*, e.title AS exam_title, p.year AS pyq_year, p.shift AS pyq_shift, m.title AS mock_title
     FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN pyq_papers p ON p.id = a.paper_id
     LEFT JOIN mock_tests m ON a.kind = 'mock' AND m.id = a.test_no AND m.exam_id = a.exam_id AND m.stage = a.stage
     WHERE a.id = ? AND a.user_id = ?`,
    [toId((await params).id), user.id],
  );
  if (!a) throw new ApiError('परिणाम नहीं मिला', 404);
  const parse = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);
  const ids: number[] = parse(a.question_ids) || [];
  const answers: Record<string, string> = parse(a.answers) || {};
  const questions = await loadQuestions(ids, true);
  const g = grade(questions, answers);
  const title = a.kind === 'pyq' ? `PYQ ${a.pyq_year ?? ''}${a.pyq_shift ? ' · ' + a.pyq_shift : ''}` : a.mock_title || `मॉक टेस्ट ${a.test_no}`;
  return ok({
    attempt: {
      id: a.id, exam_id: a.exam_id, exam_title: a.exam_title, title, kind: a.kind, stage: a.stage, test_no: a.test_no, paper_id: a.paper_id,
      total_questions: a.total_questions, correct: a.correct, wrong: a.wrong, skipped: a.skipped,
      score: Number(a.score), max_score: Number(a.max_score), time_taken_sec: a.time_taken_sec, created_at: a.created_at,
    },
    sections: g.sections,
    solutions: questions.map((q) => ({ ...q, selected: answers[String(q.id)] ?? null })),
  });
});
