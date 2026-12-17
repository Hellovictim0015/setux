// Creates all tables, default settings and the first admin.
// Usage: npm run db:setup          (add --demo to also insert one sample exam)
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_SETTINGS = {
  app_name: 'SetuX',
  tagline: 'सरकारी परीक्षा MCQ अभ्यास',
  support_email: 'techbytexsoftware@gmail.com',
  support_phone: '+918827219873',
  support_address: '',
  play_store_url: '',
  min_app_version: '1.0.0',
  maintenance: '0',
  registration_open: '1',
  default_duration: '60',
  default_marks: '2',
  default_negative: '0.5',
  policy_privacy: '',
  policy_terms: '',
  policy_refund: '',
  policy_payment: '',
};

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing in .env');
  const conn = await mysql.createConnection({ uri: url, multipleStatements: true, charset: 'utf8mb4', allowPublicKeyRetrieval: true });

  await conn.query(fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8'));
  // existing installs: users no longer need a password (WhatsApp OTP login)
  await conn.query('ALTER TABLE users MODIFY password_hash VARCHAR(255) NULL');
  // existing installs: exams.banner_image (wide banner next to the small card image)
  const [hasBanner] = await conn.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'exams' AND COLUMN_NAME = 'banner_image'");
  if (hasBanner.length === 0) await conn.query('ALTER TABLE exams ADD COLUMN banner_image VARCHAR(500) NULL AFTER image');
  // existing installs: coupon fields on orders
  const [hasCoupon] = await conn.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'coupon_code'");
  if (hasCoupon.length === 0) await conn.query('ALTER TABLE orders ADD COLUMN coupon_code VARCHAR(40) NULL AFTER amount, ADD COLUMN discount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER coupon_code');
  const [hasNameEn] = await conn.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'subjects' AND COLUMN_NAME = 'name_en'");
  if (hasNameEn.length === 0) await conn.query('ALTER TABLE subjects ADD COLUMN name_en VARCHAR(150) NULL AFTER name');
  // SEO slugs for exams + categories (existing installs get them backfilled)
  for (const t of ['exams', 'categories']) {
    const [has] = await conn.query(`SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '${t}' AND COLUMN_NAME = 'slug'`);
    if (has.length === 0) await conn.query(`ALTER TABLE ${t} ADD COLUMN slug VARCHAR(120) NULL, ADD UNIQUE KEY uq_${t}_slug (slug)`);
    const rows = (await conn.query(`SELECT id, ${t === 'exams' ? 'title' : 'name'} AS label FROM ${t} WHERE slug IS NULL`))[0];
    for (const r of rows) {
      const base = String(r.label).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || (t === 'exams' ? 'exam' : 'category');
      const [dup] = await conn.query(`SELECT 1 FROM ${t} WHERE slug = ? AND id <> ?`, [base, r.id]);
      await conn.query(`UPDATE ${t} SET slug = ? WHERE id = ?`, [dup.length ? `${base}-${r.id}` : base, r.id]);
    }
  }
  const [hasPrep] = await conn.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'prep_exam'");
  if (hasPrep.length === 0) await conn.query('ALTER TABLE users ADD COLUMN prep_exam VARCHAR(160) NULL AFTER password_hash');
  const [hasMock] = await conn.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'questions' AND COLUMN_NAME = 'mock_id'");
  if (hasMock.length === 0) {
    await conn.query('ALTER TABLE questions ADD COLUMN mock_id INT UNSIGNED NULL AFTER paper_id, ADD KEY idx_q_mock (mock_id), ADD CONSTRAINT fk_q_mock FOREIGN KEY (mock_id) REFERENCES mock_tests(id) ON DELETE CASCADE');
  }
  // bilingual questions: English variant + "single language" (universal) flag
  const [hasQEn] = await conn.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'questions' AND COLUMN_NAME = 'question_en'");
  if (hasQEn.length === 0) {
    await conn.query('ALTER TABLE questions ADD COLUMN question_en TEXT NULL AFTER question, ADD COLUMN option_a_en TEXT NULL, ADD COLUMN option_b_en TEXT NULL, ADD COLUMN option_c_en TEXT NULL, ADD COLUMN option_d_en TEXT NULL, ADD COLUMN explanation_en TEXT NULL, ADD COLUMN single_lang TINYINT(1) NOT NULL DEFAULT 0');
  }
  // speed: indexes for the list / lookup queries the API runs most
  const wantIdx = [
    ['attempts', 'idx_attempts_user_exam', '(user_id, exam_id, id)'],
    ['exams', 'idx_exams_pub', '(is_published, home_order, id)'],
    ['exams', 'idx_exams_featured', '(is_published, is_featured, featured_order)'],
    ['exams', 'idx_exams_created', '(is_published, created_at)'],
    ['enrollments', 'idx_enroll_user', '(user_id, id)'],
    ['pyq_papers', 'idx_pyq_exam_pub', '(exam_id, is_published, year)'],
    ['questions', 'idx_q_mock_order', '(mock_id, sort_order)'],
  ];
  for (const [t, name, cols] of wantIdx) {
    const [has] = await conn.query('SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?', [t, name]);
    if (has.length === 0) await conn.query(`ALTER TABLE ${t} ADD KEY ${name} ${cols}`).catch((e) => console.warn('index skipped', name, e.message));
  }
  console.log('✔ Tables ready');

  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await conn.query('INSERT IGNORE INTO settings (`key`, `value`) VALUES (?, ?)', [k, v]);
  }
  // old placeholder policies from the first seed -> empty, so the ready-made texts (src/lib/policies.ts) show
  for (const [k, like] of [['policy_privacy', 'SetuX आपका नाम%'], ['policy_terms', 'SetuX सरकारी परीक्षाओं के अभ्यास%'], ['policy_refund', 'टेस्ट सीरीज़ डिजिटल%']]) {
    await conn.query("UPDATE settings SET `value` = '' WHERE `key` = ? AND `value` LIKE ?", [k, like]);
  }
  // fill the support contact only where it is still empty (never overwrite what the admin saved)
  await conn.query("UPDATE settings SET `value` = ? WHERE `key` = 'support_email' AND (`value` IS NULL OR `value` = '')", [DEFAULT_SETTINGS.support_email]);
  await conn.query("UPDATE settings SET `value` = ? WHERE `key` = 'support_phone' AND (`value` IS NULL OR `value` = '')", [DEFAULT_SETTINGS.support_phone]);
  // Play Store reviewer login: a fixed test number + random fixed OTP, created once (change/clear it in Admin > Settings)
  const [hasRev] = await conn.query("SELECT `value` FROM settings WHERE `key` = 'review_phone' AND `value` <> ''");
  if (hasRev.length === 0) {
    const otp = String(100000 + Math.floor(Math.random() * 900000));
    await conn.query("INSERT INTO settings (`key`, `value`) VALUES ('review_phone', '9000000001') ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)");
    await conn.query("INSERT INTO settings (`key`, `value`) VALUES ('review_otp', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)", [otp]);
    console.log('✔ Review login created — see Admin > Settings > Play Store रिव्यू लॉगिन');
  }
  console.log('✔ Default settings');

  const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || '';
  if (email && password) {
    const [rows] = await conn.query('SELECT id FROM admins WHERE email = ?', [email]);
    if (rows.length === 0) {
      await conn.query("INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, 'super')", [
        process.env.ADMIN_NAME || 'Admin', email, await bcrypt.hash(password, 10),
      ]);
      console.log(`✔ Admin created: ${email}`);
    } else console.log(`• Admin already exists: ${email}`);
  }

  if (process.argv.includes('--demo')) {
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM exams');
    if (n === 0) {
      const [cat] = await conn.query("INSERT INTO categories (name, color, home_order) VALUES ('SSC', '#45B058', 1), ('रेलवे', '#F5A524', 2)");
      const [ex] = await conn.query(
        `INSERT INTO exams (category_id, title, price, mrp, language, has_pre_mains, is_published, show_on_home, is_featured, featured_tag)
         VALUES (?, 'SSC CGL 2026 — मॉक टेस्ट सीरीज़ (डेमो)', 99, 199, 'हिंदी + English', 0, 1, 1, 1, 'ट्रेंडिंग')`, [cat.insertId]);
      await conn.query("INSERT INTO exam_stages (exam_id, stage, duration_minutes) VALUES (?, 'single', 10)", [ex.insertId]);
      const [s1] = await conn.query("INSERT INTO subjects (exam_id, stage, name, questions_per_test, sort_order) VALUES (?, 'single', 'मात्रात्मक योग्यता', 2, 1)", [ex.insertId]);
      const [s2] = await conn.query("INSERT INTO subjects (exam_id, stage, name, questions_per_test, sort_order) VALUES (?, 'single', 'सामान्य जागरूकता', 2, 2)", [ex.insertId]);
      const q = 'INSERT INTO questions (subject_id, question, option_a, option_b, option_c, option_d, correct_option, marks, negative_marks, explanation, sort_order) VALUES ?';
      await conn.query(q, [[
        [s1.insertId, 'एक वस्तु ₹800 में खरीदकर ₹920 में बेची गई। लाभ प्रतिशत?', '12%', '15%', '18%', '20%', 'B', 2, 0.5, 'लाभ 120, 120/800×100 = 15%', 1],
        [s1.insertId, '25 का 40% कितना है?', '8', '10', '12', '15', 'B', 2, 0.5, null, 2],
        [s2.insertId, 'भारत की राजधानी क्या है?', 'मुंबई', 'नई दिल्ली', 'कोलकाता', 'चेन्नई', 'B', 2, 0.5, null, 1],
        [s2.insertId, 'भारतीय संविधान कब लागू हुआ?', '15 अगस्त 1947', '26 जनवरी 1950', '26 नवंबर 1949', '2 अक्टूबर 1950', 'B', 2, 0.5, null, 2],
      ]]);
      console.log('✔ Demo exam added');
    }
  }
  await conn.end();
}

main().catch((e) => {
  console.error('✖ Setup failed:', e.message);
  process.exit(1);
});
