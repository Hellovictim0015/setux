import { query, queryOne, Row } from './db';
import { headers } from 'next/headers';
import { getSettings } from './settings';

/** The app sends X-Lang: en when its UI is English; then subject names come from name_en (falls back to Hindi). */
export async function wantEnglish() {
  try { return (await headers()).get('x-lang') === 'en'; } catch { return false; }
}

export type Stage = 'single' | 'pre' | 'mains';
export const STAGE_LABEL: Record<Stage, string> = { single: 'पूरा सिलेबस', pre: 'प्रारंभिक (Pre)', mains: 'मुख्य (Mains)' };
export const OPTIONS = ['A', 'B', 'C', 'D'] as const;

export function stagesFor(exam: { has_pre_mains: number | boolean }): Stage[] {
  return exam.has_pre_mains ? ['pre', 'mains'] : ['single'];
}

export function asStage(v: unknown): Stage {
  return v === 'pre' || v === 'mains' ? v : 'single';
}

export const EXAM_CARD_SELECT = `
  SELECT e.id, e.title, e.slug, e.image, e.banner_image, e.price, e.mrp, e.short_description, e.featured_tag, e.language, e.has_pre_mains,
         e.category_id, c.name AS category_name, c.color AS category_color,
         (SELECT COUNT(*) FROM questions q JOIN subjects s ON s.id = q.subject_id WHERE s.exam_id = e.id) AS question_count,
         (SELECT COUNT(*) FROM pyq_papers p WHERE p.exam_id = e.id AND p.is_published = 1) AS pyq_count
  FROM exams e
  LEFT JOIN categories c ON c.id = e.category_id
`;

/** Hand-built mock tests of one stage (only ones that already have questions). */
export async function explicitMocks(examId: number, stage: Stage, onlyReady = true) {
  const en = await wantEnglish();
  return query<Row>(
    `SELECT m.id, IF(?, COALESCE(NULLIF(m.title_en, ''), m.title), m.title) AS title, m.duration_minutes, m.is_free, m.sort_order,
            (SELECT COUNT(*) FROM questions q WHERE q.mock_id = m.id) AS question_count,
            (SELECT COALESCE(SUM(q.marks), 0) FROM questions q WHERE q.mock_id = m.id) AS max_marks
     FROM mock_tests m WHERE m.exam_id = ? AND m.stage = ? AND m.is_published = 1
     ${onlyReady ? 'HAVING question_count > 0' : ''} ORDER BY m.sort_order ASC, m.id ASC`,
    [en, examId, stage],
  );
}

export async function hasExplicitMocks(examId: number, stage: Stage) {
  return !!(await queryOne('SELECT id FROM mock_tests WHERE exam_id = ? AND stage = ? AND is_published = 1 LIMIT 1', [examId, stage]));
}

export async function mockTestQuestionIds(mockId: number): Promise<number[]> {
  const rows = await query<{ id: number }>('SELECT id FROM questions WHERE mock_id = ? ORDER BY sort_order ASC, id ASC', [mockId]);
  return rows.map((r) => r.id);
}

export async function stageSettings(examId: number, stage: Stage) {
  const row = await queryOne<Row>('SELECT * FROM exam_stages WHERE exam_id = ? AND stage = ?', [examId, stage]);
  if (row) return { duration_minutes: Number(row.duration_minutes), default_marks: Number(row.default_marks), default_negative: Number(row.default_negative) };
  const s = await getSettings();
  return { duration_minutes: Number(s.default_duration) || 60, default_marks: Number(s.default_marks) || 1, default_negative: Number(s.default_negative) || 0 };
}

export async function subjectsWithCounts(examId: number, stage: Stage) {
  return query<Row>(
    `SELECT s.id, IF(?, COALESCE(NULLIF(s.name_en, ''), s.name), s.name) AS name, s.name AS name_hi, s.name_en, s.questions_per_test, s.sort_order,
            (SELECT COUNT(*) FROM questions q WHERE q.subject_id = s.id) AS question_count
     FROM subjects s WHERE s.exam_id = ? AND s.stage = ? ORDER BY s.sort_order ASC, s.id ASC`,
    [await wantEnglish(), examId, stage],
  );
}

/** Mock test N = the N-th block of `questions_per_test` questions from every subject. */
export function mockTestCount(subjects: Row[]) {
  const active = subjects.filter((s) => Number(s.questions_per_test) > 0);
  if (active.length === 0) return 0;
  return Math.min(...active.map((s) => Math.floor(Number(s.question_count) / Number(s.questions_per_test))));
}

export async function mockQuestionIds(examId: number, stage: Stage, testNo: number): Promise<number[]> {
  const subjects = await subjectsWithCounts(examId, stage);
  if (testNo < 1 || testNo > mockTestCount(subjects)) return [];
  const ids: number[] = [];
  for (const s of subjects) {
    const per = Number(s.questions_per_test);
    if (per <= 0) continue;
    const rows = await query<{ id: number }>(
      'SELECT id FROM questions WHERE subject_id = ? ORDER BY sort_order ASC, id ASC LIMIT ? OFFSET ?',
      [s.id, per, (testNo - 1) * per],
    );
    ids.push(...rows.map((r) => r.id));
  }
  return ids;
}

export async function paperQuestionIds(paperId: number): Promise<number[]> {
  const rows = await query<{ id: number }>('SELECT id FROM questions WHERE paper_id = ? ORDER BY sort_order ASC, id ASC', [paperId]);
  return rows.map((r) => r.id);
}

/** Questions in the given order. full=false hides the answer and explanation. */
export async function loadQuestions(ids: number[], full: boolean) {
  if (ids.length === 0) return [];
  const en = await wantEnglish();
  const rows = await query<Row>(
    `SELECT q.*, COALESCE(IF(?, COALESCE(NULLIF(s.name_en, ''), s.name), s.name), q.topic, IF(?, 'General', 'सामान्य')) AS section
     FROM questions q LEFT JOIN subjects s ON s.id = q.subject_id WHERE q.id IN (?)`,
    [en, en, ids],
  );
  const byId = new Map(rows.map((r) => [r.id as number, r]));
  return ids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((q) => {
      const r = q as Row;
      // Both variants are sent; the app switches between them (EN/HI switch on the test screen).
      // single_lang = universal question: no English variant, the one text shows in every language.
      const bi = !r.single_lang;
      const enOf = (v: unknown) => (bi && v ? v : null);
      const base = {
        id: r.id,
        section: r.section,
        question: r.question,
        question_en: enOf(r.question_en),
        single_lang: !bi,
        question_image: r.question_image,
        options: OPTIONS.map((k) => {
          const lk = k.toLowerCase();
          return { key: k, text: r[`option_${lk}`] ?? '', text_en: enOf(r[`option_${lk}_en`]), image: r[`option_${lk}_image`] ?? null };
        }),
        marks: Number(r.marks),
        negative_marks: Number(r.negative_marks),
      };
      return full ? { ...base, correct_option: r.correct_option, explanation: r.explanation, explanation_en: enOf(r.explanation_en), explanation_image: r.explanation_image } : base;
    });
}

export async function isEnrolled(userId: number, examId: number) {
  return !!(await queryOne('SELECT id FROM enrollments WHERE user_id = ? AND exam_id = ?', [userId, examId]));
}

export type FullQuestion = Awaited<ReturnType<typeof loadQuestions>>[number] & { correct_option?: string };

export function grade(questions: FullQuestion[], raw: Record<string, string>) {
  const answers: Record<string, string> = {};
  let correct = 0, wrong = 0, score = 0, max = 0;
  const sections = new Map<string, { section: string; total: number; correct: number; wrong: number; skipped: number }>();
  for (const q of questions) {
    const sec = sections.get(q.section) ?? { section: q.section, total: 0, correct: 0, wrong: 0, skipped: 0 };
    sec.total++;
    max += q.marks;
    const a = String(raw[String(q.id)] || '').toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(a)) {
      answers[String(q.id)] = a;
      if (a === q.correct_option) { correct++; score += q.marks; sec.correct++; }
      else { wrong++; score -= q.negative_marks; sec.wrong++; }
    } else sec.skipped++;
    sections.set(q.section, sec);
  }
  return {
    answers, correct, wrong, skipped: questions.length - correct - wrong,
    score: Math.round(score * 100) / 100, max_score: Math.round(max * 100) / 100,
    sections: [...sections.values()],
  };
}

/** Everything the exam page needs (app + website). */
const attemptKey = (k: string, st: string, no: unknown, pid: unknown) => `${k}|${st}|${no ?? ''}|${pid ?? ''}`;

async function attemptMapFor(userId: number | null, examId: number) {
  const rows = userId
    ? await query<Row>(
        `SELECT kind, stage, test_no, paper_id, COUNT(*) AS n, MAX(score) AS best, MAX(id) AS last_id
         FROM attempts WHERE user_id = ? AND exam_id = ? GROUP BY kind, stage, test_no, paper_id`,
        [userId, examId],
      )
    : [];
  return new Map(rows.map((r) => [attemptKey(r.kind, r.stage, r.test_no, r.paper_id), r]));
}

type Page = { offset: number; limit: number };

/** One page of a stage's mock tests (hand-built tests when present, else the auto-cut ones). */
async function testsPage(examId: number, stage: Stage, subjects: Row[], settings: Row, perTest: number, explicit: Row[], ctx: { enrolled: boolean; freeTests: number; attempts: Map<string, Row> }, pg: Page) {
  const total = explicit.length > 0 ? explicit.length : mockTestCount(subjects);
  const end = Math.min(total, pg.offset + pg.limit);
  const items = [];
  for (let i = pg.offset; i < end; i++) {
    if (explicit.length > 0) {
      const m = explicit[i];
      const a = ctx.attempts.get(attemptKey('mock', stage, m.id, null));
      const isFree = !!m.is_free;
      items.push({
        no: Number(m.id), title: String(m.title), question_count: Number(m.question_count), is_free: isFree, unlocked: ctx.enrolled || isFree,
        duration_minutes: Number(m.duration_minutes),
        attempts: a ? Number(a.n) : 0, best_score: a ? Number(a.best) : null, last_attempt_id: a ? a.last_id : null,
      });
    } else {
      const no = i + 1;
      const a = ctx.attempts.get(attemptKey('mock', stage, no, null));
      const isFree = no <= ctx.freeTests;
      items.push({
        no, title: `मॉक टेस्ट ${no}`, question_count: perTest, is_free: isFree, unlocked: ctx.enrolled || isFree,
        duration_minutes: settings.duration_minutes,
        attempts: a ? Number(a.n) : 0, best_score: a ? Number(a.best) : null, last_attempt_id: a ? a.last_id : null,
      });
    }
  }
  return { items, total, has_more: end < total };
}

function perTestOf(subjects: Row[], explicit: Row[]) {
  return explicit.length > 0
    ? Math.round(explicit.reduce((a, m) => a + Number(m.question_count), 0) / explicit.length)
    : subjects.reduce((a, s) => a + Number(s.questions_per_test), 0);
}

async function examCtx(examId: number, userId: number | null) {
  const exam = await queryOne<Row>('SELECT free_tests, has_pre_mains FROM exams WHERE id = ? AND is_published = 1', [examId]);
  if (!exam) return null;
  const [enrolled, attempts] = await Promise.all([userId ? isEnrolled(userId, examId) : Promise.resolve(false), attemptMapFor(userId, examId)]);
  return { exam, ctx: { enrolled, freeTests: Number(exam.free_tests) || 0, attempts } };
}

/** GET /exams/:id/tests?stage=&page= */
export async function examTestsPage(examId: number, userId: number | null, stage: Stage, pg: Page) {
  const base = await examCtx(examId, userId);
  if (!base) return null;
  const [settings, subjects, explicit] = await Promise.all([stageSettings(examId, stage), subjectsWithCounts(examId, stage), explicitMocks(examId, stage)]);
  return testsPage(examId, stage, subjects, settings, perTestOf(subjects, explicit), explicit, base.ctx, pg);
}

async function pyqPage(examId: number, ctx: { enrolled: boolean; attempts: Map<string, Row> }, pg: Page) {
  const papers = await query<Row>(
    `SELECT p.id, p.stage, p.year, p.shift, p.duration_minutes, p.is_free,
            (SELECT COUNT(*) FROM questions q WHERE q.paper_id = p.id) AS question_count
     FROM pyq_papers p WHERE p.exam_id = ? AND p.is_published = 1 ORDER BY p.year DESC, p.id DESC LIMIT ? OFFSET ?`,
    [examId, pg.limit + 1, pg.offset],
  );
  const items = papers.slice(0, pg.limit).map((p) => {
    const a = ctx.attempts.get(attemptKey('pyq', p.stage, null, p.id));
    return {
      id: p.id, stage: p.stage, stage_label: STAGE_LABEL[p.stage as Stage], year: p.year, shift: p.shift,
      duration_minutes: p.duration_minutes, question_count: Number(p.question_count), is_free: !!p.is_free,
      unlocked: ctx.enrolled || !!p.is_free, attempts: a ? Number(a.n) : 0, last_attempt_id: a ? a.last_id : null,
    };
  });
  return { items, has_more: papers.length > pg.limit };
}

/** GET /exams/:id/pyq?page= */
export async function examPyqPage(examId: number, userId: number | null, pg: Page) {
  const base = await examCtx(examId, userId);
  return base ? pyqPage(examId, base.ctx, pg) : null;
}

/** Exam detail: the first page of mock tests (per stage) and PYQ papers; the rest come from /tests and /pyq. */
export async function examDetail(examId: number, userId: number | null, publishedOnly = true, size = 10) {
  const exam = await queryOne<Row>(
    EXAM_CARD_SELECT.replace('SELECT e.id,', 'SELECT e.description, e.free_tests, e.is_published, e.id,') + ' WHERE e.id = ?' + (publishedOnly ? ' AND e.is_published = 1' : ''),
    [examId],
  );
  if (!exam) return null;
  const [enrolled, attempts] = await Promise.all([userId ? isEnrolled(userId, examId) : Promise.resolve(false), attemptMapFor(userId, examId)]);
  const ctx = { enrolled, freeTests: Number(exam.free_tests) || 0, attempts };
  const pg = { offset: 0, limit: size };

  const stages = await Promise.all(
    stagesFor(exam as { has_pre_mains: number }).map(async (stage) => {
      const [settings, subjects, explicit] = await Promise.all([stageSettings(examId, stage), subjectsWithCounts(examId, stage), explicitMocks(examId, stage)]);
      const perTest = perTestOf(subjects, explicit);
      const t = await testsPage(examId, stage, subjects, settings, perTest, explicit, ctx, pg);
      return {
        stage,
        label: STAGE_LABEL[stage],
        ...settings,
        questions_per_test: perTest,
        subjects: subjects.map((s) => ({ id: s.id, name: s.name, questions_per_test: Number(s.questions_per_test), question_count: Number(s.question_count) })),
        tests: t.items,
        tests_total: t.total,
        tests_has_more: t.has_more,
      };
    }),
  );

  const p = await pyqPage(examId, ctx, pg);
  return { exam, is_enrolled: enrolled, stages, pyq: p.items, pyq_has_more: p.has_more };
}
