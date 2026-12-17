'use server';

import { cleanRich } from '@/lib/rich';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { execute, query, queryOne, Row } from '@/lib/db';
import { ADMIN_COOKIE, requireAdmin } from '@/lib/admin-session';
import { signToken } from '@/lib/auth';
import { deleteImage, saveImage } from '@/lib/upload';
import { asStage, Stage } from '@/lib/exam';
import { setSettings } from '@/lib/settings';
import { uniqueSlug } from '@/lib/seo';
import { seal } from '@/lib/secret-box';

// ---------- helpers ----------
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const optStr = (fd: FormData, k: string) => str(fd, k) || null;
const num = (fd: FormData, k: string, def = 0) => {
  const raw = str(fd, k).replace('−', '-').replace('+', '');
  if (raw === '') return def;
  const v = Number(raw);
  return Number.isFinite(v) ? v : def;
};
const flag = (fd: FormData, k: string) => (fd.get(k) === 'on' || fd.get(k) === '1' ? 1 : 0);
const id = (fd: FormData, k = 'id') => {
  const v = Number(fd.get(k));
  if (!Number.isInteger(v) || v <= 0) throw new Error('Invalid id');
  return v;
};
const OPTS = ['a', 'b', 'c', 'd'] as const;

async function requireSuper() {
  const a = await requireAdmin();
  if (a.role !== 'super') redirect('/admin?error=permission');
  return a;
}

/** Replace an image column: new upload wins, "remove_<k>" clears it. */
async function nextImage(fd: FormData, key: string, current: string | null, folder: 'exams' | 'categories' | 'questions' | 'brand') {
  const uploaded = await saveImage(fd.get(key), folder);
  if (uploaded || flag(fd, `remove_${key}`)) {
    await deleteImage(current);
    return uploaded;
  }
  return current;
}

// ---------- auth ----------
export async function loginAction(fd: FormData) {
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  // .env is the source of truth: ADMIN_EMAIL + ADMIN_PASSWORD always work, and the database row is synced to them.
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD || '';
  let adminId: number | null = null;
  if (envEmail && envPass && email === envEmail && password === envPass) {
    const hash = await bcrypt.hash(envPass, 10);
    const row = await queryOne<{ id: number }>('SELECT id FROM admins WHERE email = ?', [email]);
    if (row) {
      await execute('UPDATE admins SET password_hash = ? WHERE id = ?', [hash, row.id]);
      adminId = row.id;
    } else {
      const ins = await execute('INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)', [
        process.env.ADMIN_NAME || 'Admin', email, hash, 'super',
      ]);
      adminId = ins.insertId;
    }
  } else {
    const admin = await queryOne<{ id: number; password_hash: string }>('SELECT id, password_hash FROM admins WHERE email = ?', [email]);
    if (admin && (await bcrypt.compare(password, admin.password_hash))) adminId = admin.id;
  }
  if (adminId === null) redirect('/admin/login?error=1');
  const remember = flag(fd, 'remember');
  (await cookies()).set(ADMIN_COOKIE, await signToken({ sub: String(adminId), role: 'admin' }, remember ? '30d' : '1d'), {
    httpOnly: true, sameSite: 'lax', secure: (process.env.APP_URL || '').startsWith('https://'), path: '/', maxAge: remember ? 2592000 : 86400,
  });
  redirect('/admin');
}

export async function logoutAction() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect('/admin/login');
}

export async function changePasswordAction(fd: FormData) {
  const admin = await requireAdmin();
  const row = await queryOne<{ password_hash: string }>('SELECT password_hash FROM admins WHERE id = ?', [admin.id]);
  if (!row || !(await bcrypt.compare(String(fd.get('current') ?? ''), row.password_hash))) redirect('/admin/settings?error=wrong#admins');
  const next = String(fd.get('next') ?? '');
  if (next.length < 8) redirect('/admin/settings?error=short#admins');
  await execute('UPDATE admins SET password_hash = ? WHERE id = ?', [await bcrypt.hash(next, 10), admin.id]);
  redirect('/admin/settings?saved=password#admins');
}

export async function addAdminAction(fd: FormData) {
  await requireSuper();
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  if (!email || password.length < 8) redirect('/admin/settings?error=admin#admins');
  if (await queryOne('SELECT id FROM admins WHERE email = ?', [email])) redirect('/admin/settings?error=exists#admins');
  await execute('INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)', [
    str(fd, 'name') || email, email, await bcrypt.hash(password, 10), str(fd, 'role') === 'content' ? 'content' : 'super',
  ]);
  redirect('/admin/settings?saved=admin#admins');
}

export async function deleteAdminAction(fd: FormData) {
  const me = await requireSuper();
  const aid = id(fd);
  if (aid !== me.id) await execute('DELETE FROM admins WHERE id = ?', [aid]);
  revalidatePath('/admin/settings');
}

// ---------- categories ----------
export async function createCategory(fd: FormData) {
  await requireAdmin();
  const name = str(fd, 'name');
  if (!name) redirect('/admin/categories?error=name');
  const ins = await execute('INSERT INTO categories (name, image, color, is_active, show_on_home, home_order) VALUES (?, ?, ?, 1, ?, ?)', [
    name, await saveImage(fd.get('image'), 'categories'), str(fd, 'color') || '#45B058', flag(fd, 'show_on_home'), num(fd, 'home_order'),
  ]);
  await execute('UPDATE categories SET slug = ? WHERE id = ?', [await uniqueSlug('categories', name, ins.insertId, 'category'), ins.insertId]);
  redirect('/admin/categories?saved=1');
}

export async function updateCategory(fd: FormData) {
  await requireAdmin();
  const cid = id(fd);
  const cur = await queryOne<Row>('SELECT image FROM categories WHERE id = ?', [cid]);
  if (!cur) redirect('/admin/categories');
  await execute('UPDATE categories SET name = ?, image = ?, color = ?, is_active = ?, show_on_home = ?, home_order = ? WHERE id = ?', [
    str(fd, 'name'), await nextImage(fd, 'image', cur.image, 'categories'), str(fd, 'color') || '#45B058', flag(fd, 'is_active'), flag(fd, 'show_on_home'), num(fd, 'home_order'), cid,
  ]);
  redirect('/admin/categories?saved=1');
}

export async function deleteCategory(fd: FormData) {
  await requireAdmin();
  const cid = id(fd);
  const row = await queryOne<Row>('SELECT image FROM categories WHERE id = ?', [cid]);
  await execute('DELETE FROM categories WHERE id = ?', [cid]);
  await deleteImage(row?.image);
  revalidatePath('/admin/categories');
}

// ---------- coupons ----------
export async function createCoupon(fd: FormData) {
  await requireAdmin();
  const code = str(fd, 'code').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
  const type = str(fd, 'discount_type') === 'flat' ? 'flat' : 'percent';
  const value = num(fd, 'value');
  if (!code) redirect('/admin/coupons?error=code');
  if (value <= 0 || (type === 'percent' && value > 100)) redirect('/admin/coupons?error=value');
  if (await queryOne('SELECT id FROM coupons WHERE code = ?', [code])) redirect('/admin/coupons?error=dup');
  const max = num(fd, 'max_discount', -1), limit = num(fd, 'usage_limit', -1);
  await execute(
    'INSERT INTO coupons (code, discount_type, value, max_discount, min_amount, usage_limit, expires_on, description, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
    [code, type, value, type === 'percent' && max > 0 ? max : null, Math.max(0, num(fd, 'min_amount')), limit > 0 ? Math.floor(limit) : null, optStr(fd, 'expires_on'), optStr(fd, 'description')],
  );
  redirect('/admin/coupons?saved=1');
}

export async function toggleCoupon(fd: FormData) {
  await requireAdmin();
  await execute('UPDATE coupons SET is_active = 1 - is_active WHERE id = ?', [id(fd)]);
  revalidatePath('/admin/coupons');
}

export async function deleteCoupon(fd: FormData) {
  await requireAdmin();
  await execute('DELETE FROM coupons WHERE id = ?', [id(fd)]);
  revalidatePath('/admin/coupons');
}

// ---------- exams ----------
function examValues(fd: FormData) {
  const cat = num(fd, 'category_id');
  const mrp = num(fd, 'mrp', -1);
  return [
    cat > 0 ? cat : null, str(fd, 'title'), optStr(fd, 'short_description'), optStr(fd, 'description'),
    Math.max(0, num(fd, 'price')), mrp > 0 ? mrp : null, optStr(fd, 'language'), Math.max(0, Math.floor(num(fd, 'free_tests', 1))), flag(fd, 'is_published'),
  ];
}

export async function createExam(fd: FormData) {
  await requireAdmin();
  if (!str(fd, 'title')) redirect('/admin/exams?error=title');
  const res = await execute(
    `INSERT INTO exams (category_id, title, short_description, description, price, mrp, language, free_tests, is_published, image, banner_image)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [...examValues(fd), await saveImage(fd.get('image'), 'exams'), await saveImage(fd.get('banner_image'), 'exams')],
  );
  await execute('UPDATE exams SET slug = ? WHERE id = ?', [await uniqueSlug('exams', str(fd, 'slug') || str(fd, 'title'), res.insertId, 'exam'), res.insertId]);
  redirect(`/admin/exams/${res.insertId}?saved=created`);
}

export async function updateExam(fd: FormData) {
  await requireAdmin();
  const eid = id(fd);
  const cur = await queryOne<Row>('SELECT image, banner_image FROM exams WHERE id = ?', [eid]);
  if (!cur) redirect('/admin/exams');
  await execute(
    `UPDATE exams SET category_id = ?, title = ?, short_description = ?, description = ?, price = ?, mrp = ?, language = ?, free_tests = ?, is_published = ?, image = ?, banner_image = ?
     WHERE id = ?`,
    [...examValues(fd), await nextImage(fd, 'image', cur.image, 'exams'), await nextImage(fd, 'banner_image', cur.banner_image, 'exams'), eid],
  );
  // URL slug: the admin may edit it; blank keeps the current one (old links keep working through the numeric-id redirect)
  const wanted = str(fd, 'slug');
  if (wanted) await execute('UPDATE exams SET slug = ? WHERE id = ?', [await uniqueSlug('exams', wanted, eid, 'exam'), eid]);
  redirect(`/admin/exams/${eid}?saved=1#edit`);
}

export async function deleteExam(fd: FormData) {
  await requireAdmin();
  const eid = id(fd);
  const paid = await queryOne<Row>("SELECT COUNT(*) AS n FROM orders WHERE exam_id = ? AND status = 'paid'", [eid]);
  if (paid && Number(paid.n) > 0) redirect(`/admin/exams/${eid}?error=has_sales`);
  const row = await queryOne<Row>('SELECT image, banner_image FROM exams WHERE id = ?', [eid]);
  await execute('DELETE FROM exams WHERE id = ?', [eid]);
  await deleteImage(row?.image);
  await deleteImage(row?.banner_image);
  redirect('/admin/exams?deleted=1');
}

/** Pre/Mains on: existing single syllabus becomes "pre". Off: "pre" becomes the single syllabus again. */
export async function togglePreMains(fd: FormData) {
  await requireAdmin();
  const eid = id(fd);
  const e = await queryOne<Row>('SELECT has_pre_mains FROM exams WHERE id = ?', [eid]);
  if (!e) redirect('/admin/exams');
  const on = !e.has_pre_mains;
  const [from, to] = on ? ['single', 'pre'] : ['pre', 'single'];
  await execute('UPDATE subjects SET stage = ? WHERE exam_id = ? AND stage = ?', [to, eid, from]);
  await execute('UPDATE pyq_papers SET stage = ? WHERE exam_id = ? AND stage = ?', [to, eid, from]);
  await execute('UPDATE mock_tests SET stage = ? WHERE exam_id = ? AND stage = ?', [to, eid, from]);
  await execute('DELETE FROM exam_stages WHERE exam_id = ? AND stage = ?', [eid, to]);
  await execute('UPDATE exam_stages SET stage = ? WHERE exam_id = ? AND stage = ?', [to, eid, from]);
  await execute('UPDATE exams SET has_pre_mains = ? WHERE id = ?', [on ? 1 : 0, eid]);
  redirect(`/admin/exams/${eid}?stage=${on ? 'pre' : 'single'}`);
}

export async function saveStageSettings(fd: FormData) {
  await requireAdmin();
  const eid = id(fd, 'exam_id');
  const stage = asStage(str(fd, 'stage'));
  await execute(
    `INSERT INTO exam_stages (exam_id, stage, duration_minutes, default_marks, default_negative) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE duration_minutes = VALUES(duration_minutes), default_marks = VALUES(default_marks), default_negative = VALUES(default_negative)`,
    [eid, stage, Math.max(1, Math.floor(num(fd, 'duration_minutes', 60))), Math.abs(num(fd, 'default_marks', 2)), Math.abs(num(fd, 'default_negative', 0.5))],
  );
  redirect(`/admin/exams/${eid}?stage=${stage}&saved=settings`);
}

// ---------- subjects ----------
export async function createSubject(fd: FormData) {
  await requireAdmin();
  const eid = id(fd, 'exam_id');
  const stage = asStage(str(fd, 'stage'));
  const name = str(fd, 'name');
  if (!name) redirect(`/admin/exams/${eid}?stage=${stage}&error=subject`);
  const max = await queryOne<Row>('SELECT COALESCE(MAX(sort_order), 0) AS m FROM subjects WHERE exam_id = ? AND stage = ?', [eid, stage]);
  await execute('INSERT INTO subjects (exam_id, stage, name, name_en, questions_per_test, sort_order) VALUES (?, ?, ?, ?, ?, ?)', [
    eid, stage, name, optStr(fd, 'name_en'), Math.max(1, Math.floor(num(fd, 'questions_per_test', 25))), Number(max?.m ?? 0) + 1,
  ]);
  redirect(`/admin/exams/${eid}?stage=${stage}&saved=subject`);
}

export async function updateSubject(fd: FormData) {
  await requireAdmin();
  const sid = id(fd);
  const s = await queryOne<Row>('SELECT exam_id, stage FROM subjects WHERE id = ?', [sid]);
  if (!s) redirect('/admin/exams');
  await execute('UPDATE subjects SET name = ?, name_en = ?, questions_per_test = ?, sort_order = ? WHERE id = ?', [
    str(fd, 'name'), optStr(fd, 'name_en'), Math.max(1, Math.floor(num(fd, 'questions_per_test', 25))), num(fd, 'sort_order'), sid,
  ]);
  redirect(`/admin/subjects/${sid}?saved=subject`);
}

export async function deleteSubject(fd: FormData) {
  await requireAdmin();
  const sid = id(fd);
  const s = await queryOne<Row>('SELECT exam_id, stage FROM subjects WHERE id = ?', [sid]);
  await execute('DELETE FROM subjects WHERE id = ?', [sid]);
  redirect(s ? `/admin/exams/${s.exam_id}?stage=${s.stage}` : '/admin/exams');
}

// ---------- hand-built mock tests ----------
export async function createMock(fd: FormData) {
  await requireAdmin();
  const eid = id(fd, 'exam_id');
  const stage = asStage(str(fd, 'stage'));
  const title = str(fd, 'title');
  if (!title) redirect(`/admin/exams/${eid}?stage=${stage}&error=mock#mocks`);
  const max = await queryOne<Row>('SELECT COALESCE(MAX(sort_order), 0) AS m FROM mock_tests WHERE exam_id = ? AND stage = ?', [eid, stage]);
  const res = await execute('INSERT INTO mock_tests (exam_id, stage, title, title_en, duration_minutes, is_free, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, ?)', [
    eid, stage, title, optStr(fd, 'title_en'), Math.max(1, Math.floor(num(fd, 'duration_minutes', 60))), flag(fd, 'is_free'), Number(max?.m ?? 0) + 1,
  ]);
  redirect(`/admin/mocks/${res.insertId}?saved=created`);
}

export async function updateMock(fd: FormData) {
  await requireAdmin();
  const mid = id(fd);
  await execute('UPDATE mock_tests SET title = ?, title_en = ?, duration_minutes = ?, sort_order = ?, is_free = ?, is_published = ? WHERE id = ?', [
    str(fd, 'title') || 'मॉक टेस्ट', optStr(fd, 'title_en'), Math.max(1, Math.floor(num(fd, 'duration_minutes', 60))), Math.floor(num(fd, 'sort_order')), flag(fd, 'is_free'), flag(fd, 'is_published'), mid,
  ]);
  redirect(`/admin/mocks/${mid}?saved=mock`);
}

export async function deleteMock(fd: FormData) {
  await requireAdmin();
  const mid = id(fd);
  const m = await queryOne<Row>('SELECT exam_id, stage FROM mock_tests WHERE id = ?', [mid]);
  if (!m) redirect('/admin/exams');
  const imgs = await query<Row>('SELECT question_image, explanation_image, option_a_image, option_b_image, option_c_image, option_d_image FROM questions WHERE mock_id = ?', [mid]);
  await execute('DELETE FROM mock_tests WHERE id = ?', [mid]); // its questions go with it
  for (const q of imgs) for (const k of Object.keys(q)) await deleteImage(q[k]);
  redirect(`/admin/exams/${m.exam_id}?stage=${m.stage}&saved=mockdel#mocks`);
}

// ---------- PYQ papers ----------
export async function createPaper(fd: FormData) {
  await requireAdmin();
  const eid = id(fd, 'exam_id');
  const year = Math.floor(num(fd, 'year'));
  if (!year) redirect('/admin/pyq?error=year');
  const res = await execute('INSERT INTO pyq_papers (exam_id, stage, year, shift, duration_minutes, is_free, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    eid, asStage(str(fd, 'stage')), year, optStr(fd, 'shift'), Math.max(1, Math.floor(num(fd, 'duration_minutes', 60))), flag(fd, 'is_free'), flag(fd, 'is_published'),
  ]);
  redirect(`/admin/pyq/${res.insertId}?saved=created`);
}

export async function updatePaper(fd: FormData) {
  await requireAdmin();
  const pid = id(fd);
  await execute('UPDATE pyq_papers SET stage = ?, year = ?, shift = ?, duration_minutes = ?, is_free = ?, is_published = ? WHERE id = ?', [
    asStage(str(fd, 'stage')), Math.floor(num(fd, 'year')), optStr(fd, 'shift'), Math.max(1, Math.floor(num(fd, 'duration_minutes', 60))), flag(fd, 'is_free'), flag(fd, 'is_published'), pid,
  ]);
  redirect(`/admin/pyq/${pid}?saved=paper`);
}

export async function deletePaper(fd: FormData) {
  await requireAdmin();
  await execute('DELETE FROM pyq_papers WHERE id = ?', [id(fd)]);
  redirect('/admin/pyq?deleted=1');
}

// ---------- questions ----------
type Owner = { col: 'subject_id' | 'paper_id' | 'mock_id'; id: number; back: string };

async function ownerFrom(fd: FormData): Promise<Owner> {
  const sid = Number(fd.get('subject_id') || 0);
  if (sid > 0) return { col: 'subject_id', id: sid, back: `/admin/subjects/${sid}` };
  const pid = Number(fd.get('paper_id') || 0);
  if (pid > 0) return { col: 'paper_id', id: pid, back: `/admin/pyq/${pid}` };
  const mid = Number(fd.get('mock_id') || 0);
  if (mid > 0) return { col: 'mock_id', id: mid, back: `/admin/mocks/${mid}` };
  throw new Error('Question owner missing');
}

async function defaultsFor(owner: Owner) {
  const row = owner.col === 'subject_id'
    ? await queryOne<Row>('SELECT st.default_marks, st.default_negative FROM subjects s LEFT JOIN exam_stages st ON st.exam_id = s.exam_id AND st.stage = s.stage WHERE s.id = ?', [owner.id])
    : owner.col === 'mock_id'
      ? await queryOne<Row>('SELECT st.default_marks, st.default_negative FROM mock_tests m LEFT JOIN exam_stages st ON st.exam_id = m.exam_id AND st.stage = m.stage WHERE m.id = ?', [owner.id])
      : await queryOne<Row>('SELECT st.default_marks, st.default_negative FROM pyq_papers p LEFT JOIN exam_stages st ON st.exam_id = p.exam_id AND st.stage = p.stage WHERE p.id = ?', [owner.id]);
  return { marks: row?.default_marks != null ? Number(row.default_marks) : 2, negative: row?.default_negative != null ? Number(row.default_negative) : 0.5 };
}

async function questionFields(fd: FormData, owner: Owner, cur: Row | null) {
  const correct = str(fd, 'correct_option').toUpperCase();
  if (!['A', 'B', 'C', 'D'].includes(correct)) redirect(`${owner.back}?error=correct`);
  const d = await defaultsFor(owner);
  const useDefault = flag(fd, 'use_default_marks');
  const values: Record<string, unknown> = {
    topic: optStr(fd, 'topic'),
    question: cleanRich(str(fd, 'question')),
    question_en: cleanRich(str(fd, 'question_en')) || null,
    single_lang: flag(fd, 'single_lang') ? 1 : 0,
    question_image: await nextImage(fd, 'question_image', cur?.question_image ?? null, 'questions'),
    correct_option: correct,
    marks: useDefault ? d.marks : Math.abs(num(fd, 'marks', d.marks)),
    negative_marks: useDefault ? d.negative : Math.abs(num(fd, 'negative_marks', d.negative)),
    explanation: cleanRich(str(fd, 'explanation')) || null,
    explanation_en: cleanRich(str(fd, 'explanation_en')) || null,
    explanation_image: await nextImage(fd, 'explanation_image', cur?.explanation_image ?? null, 'questions'),
    difficulty: ['easy', 'medium', 'hard'].includes(str(fd, 'difficulty')) ? str(fd, 'difficulty') : 'medium',
  };
  for (const o of OPTS) {
    values[`option_${o}`] = cleanRich(str(fd, `option_${o}`)) || null;
    values[`option_${o}_en`] = cleanRich(str(fd, `option_${o}_en`)) || null;
    values[`option_${o}_image`] = await nextImage(fd, `option_${o}_image`, cur?.[`option_${o}_image`] ?? null, 'questions');
  }
  if (!values.question && !values.question_image) redirect(`${owner.back}?error=question`);
  for (const o of OPTS) if (!values[`option_${o}`] && !values[`option_${o}_image`]) redirect(`${owner.back}?error=options`);
  if (values.single_lang) {
    // universal question: one text for every language
    for (const k of ['question_en', 'explanation_en', ...OPTS.map((o) => `option_${o}_en`)]) values[k] = null;
  } else {
    // bilingual: whatever is written in Hindi must also be written in English (and the other way round for the explanation)
    if (values.question && !values.question_en) redirect(`${owner.back}?error=question_en`);
    for (const o of OPTS) if (values[`option_${o}`] && !values[`option_${o}_en`]) redirect(`${owner.back}?error=options_en`);
    if (!values.explanation !== !values.explanation_en) redirect(`${owner.back}?error=explanation_en`);
  }
  return values;
}

export async function createQuestion(fd: FormData) {
  await requireAdmin();
  const owner = await ownerFrom(fd);
  const v = await questionFields(fd, owner, null);
  const max = await queryOne<Row>(`SELECT COALESCE(MAX(sort_order), 0) AS m FROM questions WHERE ${owner.col} = ?`, [owner.id]);
  v[owner.col] = owner.id;
  v.sort_order = Number(max?.m ?? 0) + 1;
  const cols = Object.keys(v);
  await execute(`INSERT INTO questions (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, cols.map((c) => v[c]));
  redirect(`${owner.back}?saved=question${flag(fd, 'next') ? '#editor' : ''}`);
}

export async function updateQuestion(fd: FormData) {
  await requireAdmin();
  const qid = id(fd);
  const cur = await queryOne<Row>('SELECT * FROM questions WHERE id = ?', [qid]);
  if (!cur) redirect('/admin/exams');
  const owner: Owner = cur.subject_id
    ? { col: 'subject_id', id: cur.subject_id, back: `/admin/subjects/${cur.subject_id}` }
    : cur.mock_id
      ? { col: 'mock_id', id: cur.mock_id, back: `/admin/mocks/${cur.mock_id}` }
      : { col: 'paper_id', id: cur.paper_id, back: `/admin/pyq/${cur.paper_id}` };
  const v = await questionFields(fd, owner, cur);
  v.sort_order = num(fd, 'sort_order', cur.sort_order);
  const cols = Object.keys(v);
  await execute(`UPDATE questions SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => v[c]), qid]);
  redirect(`${owner.back}?saved=question`);
}

export async function deleteQuestion(fd: FormData) {
  await requireAdmin();
  const qid = id(fd);
  const q = await queryOne<Row>('SELECT * FROM questions WHERE id = ?', [qid]);
  await execute('DELETE FROM questions WHERE id = ?', [qid]);
  if (q) {
    for (const k of ['question_image', 'explanation_image', ...OPTS.map((o) => `option_${o}_image`)]) await deleteImage(q[k]);
    revalidatePath(q.subject_id ? `/admin/subjects/${q.subject_id}` : q.mock_id ? `/admin/mocks/${q.mock_id}` : `/admin/pyq/${q.paper_id}`);
  }
}

/** JSON import — format: see /demo-questions.json */
export async function importQuestionsJson(fd: FormData) {
  await requireAdmin();
  const owner = await ownerFrom(fd);
  const file = fd.get('file');
  if (!file || typeof file === 'string' || file.size === 0) redirect(`${owner.back}?error=json#json`);
  if (file.size > 5 * 1024 * 1024) redirect(`${owner.back}?error=json_size#json`);

  let data: unknown;
  try {
    data = JSON.parse((await file.text()).replace(/^﻿/, ''));
  } catch {
    redirect(`${owner.back}?error=json_parse#json`);
  }
  const list: unknown[] = Array.isArray(data) ? data : Array.isArray((data as Row)?.questions) ? (data as Row).questions : [];
  if (list.length === 0) redirect(`${owner.back}?error=json_empty#json`);

  const d = await defaultsFor(owner);
  const s = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
  const url = (v: unknown) => {
    const t = s(v);
    return t && (/^https?:\/\//i.test(t) || t.startsWith('/api/uploads/')) ? t : null;
  };
  const numOr = (v: unknown, def: number) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? def : Math.abs(Number(v)));

  if (flag(fd, 'replace')) await execute(`DELETE FROM questions WHERE ${owner.col} = ?`, [owner.id]);
  const max = await queryOne<Row>(`SELECT COALESCE(MAX(sort_order), 0) AS m FROM questions WHERE ${owner.col} = ?`, [owner.id]);
  let order = Number(max?.m ?? 0);
  const rows: unknown[][] = [];
  const errors: string[] = [];

  list.forEach((raw, i) => {
    const q = (raw ?? {}) as Row;
    const n = i + 1;
    const opts: { text: string | null; image: string | null }[] = [];
    if (Array.isArray(q.options)) {
      for (const o of q.options.slice(0, 4)) {
        if (o && typeof o === 'object') opts.push({ text: cleanRich((o as Row).text) || null, image: url((o as Row).image) });
        else opts.push({ text: cleanRich(o) || null, image: null });
      }
    } else {
      for (const k of OPTS) opts.push({ text: cleanRich(q[`option_${k}`]) || null, image: url(q[`option_${k}_image`]) });
    }
    const question = cleanRich(q.question);
    const enOpts = Array.isArray(q.options_en) ? q.options_en.slice(0, 4).map((x: unknown) => cleanRich(x) || null) : [null, null, null, null];
    while (enOpts.length < 4) enOpts.push(null);
    const qImg = url(q.question_image);
    let correct = s(q.correct ?? q.correct_option ?? q.answer).toUpperCase();
    if (/^[1-4]$/.test(correct)) correct = 'ABCD'[Number(correct) - 1];
    if (!question && !qImg) return errors.push(`प्रश्न ${n}: "question" खाली है`);
    if (opts.length !== 4 || opts.some((o) => !o.text && !o.image)) return errors.push(`प्रश्न ${n}: 4 विकल्प चाहिए (हर एक में text या image)`);
    if (!['A', 'B', 'C', 'D'].includes(correct)) return errors.push(`प्रश्न ${n}: "correct" A, B, C या D होना चाहिए`);
    const single = q.single_language === true || q.single_language === 1 || q.single_language === 'true';
    const qEn = cleanRich(q.question_en);
    const expHi = cleanRich(q.explanation);
    const expEn = cleanRich(q.explanation_en);
    if (!single) {
      // bilingual question: English must be filled wherever Hindi is (use "single_language": true for a one-language question)
      if (question && !qEn) return errors.push(`प्रश्न ${n}: "question_en" (English प्रश्न) चाहिए — या "single_language": true रखें`);
      if (opts.some((o, k) => o.text && !enOpts[k])) return errors.push(`प्रश्न ${n}: "options_en" में चारों विकल्प चाहिए`);
      if (!expHi !== !expEn) return errors.push(`प्रश्न ${n}: "explanation" और "explanation_en" दोनों भरें`);
    }
    order++;
    rows.push([
      owner.col === 'subject_id' ? owner.id : null, owner.col === 'paper_id' ? owner.id : null, owner.col === 'mock_id' ? owner.id : null, s(q.topic) || null, question, qImg,
      opts[0].text, opts[0].image, opts[1].text, opts[1].image, opts[2].text, opts[2].image, opts[3].text, opts[3].image,
      correct, numOr(q.marks, d.marks), numOr(q.negative_marks ?? q.negative, d.negative), cleanRich(q.explanation) || null, url(q.explanation_image),
      ['easy', 'medium', 'hard'].includes(s(q.difficulty)) ? s(q.difficulty) : 'medium', order,
      single ? null : qEn || null, single ? null : enOpts[0], single ? null : enOpts[1], single ? null : enOpts[2], single ? null : enOpts[3], single ? null : expEn || null,
      single ? 1 : 0,
    ]);
  });

  if (rows.length) {
    await execute(
      `INSERT INTO questions (subject_id, paper_id, mock_id, topic, question, question_image, option_a, option_a_image, option_b, option_b_image,
         option_c, option_c_image, option_d, option_d_image, correct_option, marks, negative_marks, explanation, explanation_image, difficulty, sort_order,
         question_en, option_a_en, option_b_en, option_c_en, option_d_en, explanation_en, single_lang) VALUES ?`,
      [rows],
    );
  }
  const err = errors.length ? `&errors=${encodeURIComponent(errors.slice(0, 8).join(' | '))}&err_count=${errors.length}` : '';
  redirect(`${owner.back}?imported=${rows.length}${err}#json`);
}

// ---------- home page management ----------
export async function saveHomeSettings(fd: FormData) {
  await requireAdmin();
  for (const c of await query<Row>('SELECT id FROM categories')) {
    await execute('UPDATE categories SET show_on_home = ?, home_order = ? WHERE id = ?', [flag(fd, `cat_show_${c.id}`), num(fd, `cat_order_${c.id}`), c.id]);
  }
  for (const e of await query<Row>('SELECT id FROM exams')) {
    await execute('UPDATE exams SET show_on_home = ?, home_order = ?, is_featured = ?, featured_order = ?, featured_tag = ? WHERE id = ?', [
      flag(fd, `exam_home_${e.id}`), num(fd, `exam_order_${e.id}`), flag(fd, `exam_featured_${e.id}`), num(fd, `exam_forder_${e.id}`), optStr(fd, `exam_tag_${e.id}`), e.id,
    ]);
  }
  revalidatePath('/');
  redirect('/admin/home-manage?saved=1');
}

// ---------- users ----------
export async function toggleUser(fd: FormData) {
  await requireAdmin();
  await execute('UPDATE users SET is_active = 1 - is_active WHERE id = ?', [id(fd)]);
  revalidatePath('/admin/users');
}

/** Pin an exam to the front of one user's app (home banner + latest exams). Does not give paid access. */
export async function assignExam(fd: FormData) {
  await requireAdmin();
  await execute('INSERT IGNORE INTO user_exams (user_id, exam_id) VALUES (?, ?)', [id(fd, 'user_id'), id(fd, 'exam_id')]);
  revalidatePath('/admin/users');
}

export async function unassignExam(fd: FormData) {
  await requireAdmin();
  await execute('DELETE FROM user_exams WHERE user_id = ? AND exam_id = ?', [id(fd, 'user_id'), id(fd, 'exam_id')]);
  revalidatePath('/admin/users');
}

// ---------- contact messages ----------
export async function markMessageRead(fd: FormData) {
  await requireAdmin();
  await execute('UPDATE contact_messages SET is_read = 1 WHERE id = ?', [id(fd)]);
  revalidatePath('/admin/messages');
}

// ---------- settings ----------
const SETTING_KEYS: Record<string, string[]> = {
  general: ['app_name', 'tagline', 'support_email', 'support_phone', 'support_address'],
  tests: ['default_duration', 'default_marks', 'default_negative'],
  app: ['min_app_version', 'play_store_url'],
  review: ['review_phone', 'review_otp'],
  policies: ['policy_privacy', 'policy_terms', 'policy_refund', 'policy_payment'],
};

export async function saveRazorpayAction(fd: FormData) {
  await requireSuper();
  const keyId = str(fd, 'razorpay_key_id');
  const secret = String(fd.get('razorpay_key_secret') ?? '').trim();
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) redirect('/admin/settings?error=rzp#payment');
  const values: Record<string, string> = { razorpay_key_id: keyId };
  if (secret) values.razorpay_key_secret = seal(secret); // blank = keep the saved secret
  else if (!(await queryOne("SELECT 1 FROM settings WHERE `key` = 'razorpay_key_secret' AND `value` <> ''")) && !process.env.RAZORPAY_KEY_SECRET) redirect('/admin/settings?error=rzp_secret#payment');
  await setSettings(values);
  redirect('/admin/settings?saved=payment#payment');
}

export async function saveSettingsAction(fd: FormData) {
  await requireSuper();
  const section = str(fd, 'section');
  const values: Record<string, string> = {};
  for (const k of SETTING_KEYS[section] || []) values[k] = String(fd.get(k) ?? '').trim();
  if (section === 'app') {
    values.maintenance = flag(fd, 'maintenance') ? '1' : '0';
    values.registration_open = flag(fd, 'registration_open') ? '1' : '0';
  }
  if (section === 'general') {
    const cur = await queryOne<Row>("SELECT `value` FROM settings WHERE `key` = 'logo'");
    const logo = await nextImage(fd, 'logo', cur?.value || null, 'brand');
    values.logo = logo || '';
  }
  await setSettings(values);
  revalidatePath('/', 'layout');
  redirect(`/admin/settings?saved=${section}#${section}`);
}
