import { execute, queryOne, Row } from './db';
import { ApiError, ApiUser } from './api';
import { asStage, hasExplicitMocks, isEnrolled, loadQuestions, mockQuestionIds, mockTestQuestionIds, wantEnglish, paperQuestionIds, grade, Stage, STAGE_LABEL, stageSettings } from './exam';

export type PaperRef = { kind: 'mock'; examId: number; stage: Stage; testNo: number } | { kind: 'pyq'; paperId: number };

/** Resolves a mock test or a PYQ paper and checks that the user may open it. */
export async function resolvePaper(ref: PaperRef, user: ApiUser) {
  if (ref.kind === 'mock') {
    const exam = await queryOne<Row>('SELECT id, title, free_tests, has_pre_mains FROM exams WHERE id = ? AND is_published = 1', [ref.examId]);
    if (!exam) throw new ApiError('परीक्षा नहीं मिली', 404);
    const stage = exam.has_pre_mains ? (ref.stage === 'mains' ? 'mains' : 'pre') : 'single';
    if (await hasExplicitMocks(ref.examId, stage)) {
      // hand-built mock test: testNo is the mock test's id
      const m = await queryOne<Row>('SELECT * FROM mock_tests WHERE id = ? AND exam_id = ? AND stage = ? AND is_published = 1', [ref.testNo, ref.examId, stage]);
      if (!m) throw new ApiError('टेस्ट नहीं मिला', 404);
      const mids = await mockTestQuestionIds(m.id);
      if (mids.length === 0) throw new ApiError('इस टेस्ट में अभी प्रश्न नहीं हैं', 404);
      if (!m.is_free && !(await isEnrolled(user.id, exam.id))) throw new ApiError('यह टेस्ट खोलने के लिए परीक्षा खरीदें', 403);
      const en = await wantEnglish();
      return {
        examId: exam.id as number, examTitle: exam.title as string, kind: 'mock' as const, stage, testNo: ref.testNo, paperId: null,
        title: String((en && m.title_en) || m.title), duration: Number(m.duration_minutes), ids: mids,
      };
    }
    const ids = await mockQuestionIds(ref.examId, stage, ref.testNo);
    if (ids.length === 0) throw new ApiError('टेस्ट नहीं मिला', 404);
    const allowed = ref.testNo <= Number(exam.free_tests) || (await isEnrolled(user.id, exam.id));
    if (!allowed) throw new ApiError('यह टेस्ट खोलने के लिए परीक्षा खरीदें', 403);
    const st = await stageSettings(exam.id, stage);
    return {
      examId: exam.id as number, examTitle: exam.title as string, kind: 'mock' as const, stage, testNo: ref.testNo, paperId: null,
      title: `मॉक टेस्ट ${ref.testNo}` + (exam.has_pre_mains ? ` · ${STAGE_LABEL[stage]}` : ''),
      duration: st.duration_minutes, ids,
    };
  }
  const p = await queryOne<Row>(
    `SELECT p.*, e.title AS exam_title, e.is_published AS exam_published FROM pyq_papers p JOIN exams e ON e.id = p.exam_id WHERE p.id = ?`,
    [ref.paperId],
  );
  if (!p || !p.is_published || !p.exam_published) throw new ApiError('प्रश्न पत्र नहीं मिला', 404);
  const allowed = !!p.is_free || (await isEnrolled(user.id, p.exam_id));
  if (!allowed) throw new ApiError('यह पेपर खोलने के लिए परीक्षा खरीदें', 403);
  const ids = await paperQuestionIds(p.id);
  if (ids.length === 0) throw new ApiError('इस पेपर में अभी प्रश्न नहीं हैं', 404);
  return {
    examId: p.exam_id as number, examTitle: p.exam_title as string, kind: 'pyq' as const, stage: asStage(p.stage), testNo: null, paperId: p.id as number,
    title: `PYQ ${p.year}${p.shift ? ' · ' + p.shift : ''}`, duration: Number(p.duration_minutes), ids,
  };
}

export async function paperForTaking(ref: PaperRef, user: ApiUser) {
  const r = await resolvePaper(ref, user);
  const questions = await loadQuestions(r.ids, false);
  return {
    paper: {
      kind: r.kind, exam_id: r.examId, exam_title: r.examTitle, stage: r.stage, test_no: r.testNo, paper_id: r.paperId,
      title: r.title, duration_minutes: r.duration, question_count: questions.length,
      max_score: questions.reduce((a, q) => a + q.marks, 0),
    },
    questions,
  };
}

export async function submitPaper(ref: PaperRef, user: ApiUser, rawAnswers: Record<string, string>, timeTaken: number) {
  const r = await resolvePaper(ref, user);
  const questions = await loadQuestions(r.ids, true);
  const g = grade(questions, rawAnswers || {});
  const res = await execute(
    `INSERT INTO attempts (user_id, exam_id, kind, stage, test_no, paper_id, question_ids, answers, total_questions, correct, wrong, skipped, score, max_score, time_taken_sec)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [user.id, r.examId, r.kind, r.stage, r.testNo, r.paperId, JSON.stringify(r.ids), JSON.stringify(g.answers), questions.length,
      g.correct, g.wrong, g.skipped, g.score, g.max_score, Math.max(0, Math.min(Number(timeTaken) || 0, 86400))],
  );
  return { attempt_id: res.insertId, total_questions: questions.length, correct: g.correct, wrong: g.wrong, skipped: g.skipped, score: g.score, max_score: g.max_score, sections: g.sections };
}
