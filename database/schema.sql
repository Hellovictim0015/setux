-- SetuX — Govt exam MCQ app — MySQL 8 / MariaDB 10.5+ schema
-- Run with: npm run db:setup

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super','content') NOT NULL DEFAULT 'super',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(191) NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  prep_exam VARCHAR(160) NULL,          -- "which exam are you preparing for" (asked in the app on first open)
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exams the admin assigned to a user: shown first in that user's app (home banner + latest exams)
CREATE TABLE IF NOT EXISTS user_exams (
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, exam_id),
  CONSTRAINT fk_ue_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ue_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- WhatsApp login OTPs (stored as HMAC hash, expire in 5 min)
CREATE TABLE IF NOT EXISTS otp_codes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  used TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  KEY idx_otp_phone (phone, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Key/value settings edited from Admin > Settings (app name, support, policies, toggles ...)
CREATE TABLE IF NOT EXISTS settings (
  `key` VARCHAR(80) PRIMARY KEY,
  `value` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NULL UNIQUE,
  image VARCHAR(500) NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#45B058',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  show_on_home TINYINT(1) NOT NULL DEFAULT 1,
  home_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- An exam = what the user buys (image + title + price).
CREATE TABLE IF NOT EXISTS exams (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(120) NULL UNIQUE,        -- SEO URL: /exams/<slug>
  short_description VARCHAR(500) NULL,
  description TEXT NULL,
  image VARCHAR(500) NULL,            -- small card image
  banner_image VARCHAR(500) NULL,     -- wide banner image (home banner, all-exams list)
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  mrp DECIMAL(10,2) NULL,
  language VARCHAR(100) NULL,
  has_pre_mains TINYINT(1) NOT NULL DEFAULT 0,  -- off = one syllabus ("single")
  free_tests INT NOT NULL DEFAULT 1,           -- first N mock tests are free
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  show_on_home TINYINT(1) NOT NULL DEFAULT 0,
  home_order INT NOT NULL DEFAULT 0,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  featured_order INT NOT NULL DEFAULT 0,
  featured_tag VARCHAR(60) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_exams_category (category_id),
  CONSTRAINT fk_exams_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Test settings per stage: single | pre | mains
CREATE TABLE IF NOT EXISTS exam_stages (
  exam_id INT UNSIGNED NOT NULL,
  stage ENUM('single','pre','mains') NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 60,
  default_marks DECIMAL(6,2) NOT NULL DEFAULT 2,
  default_negative DECIMAL(6,2) NOT NULL DEFAULT 0.5,
  PRIMARY KEY (exam_id, stage),
  CONSTRAINT fk_stage_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Syllabus subjects (सामान्य बुद्धि, सामान्य जागरूकता …). questions_per_test = how many questions
-- of this subject go into one mock test. Mock test N = the N-th block of questions of every subject.
CREATE TABLE IF NOT EXISTS subjects (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  stage ENUM('single','pre','mains') NOT NULL DEFAULT 'single',
  name VARCHAR(150) NOT NULL,          -- Hindi (default) name
  name_en VARCHAR(150) NULL,           -- English name, shown when the app is in English
  questions_per_test INT NOT NULL DEFAULT 25,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_subjects_exam (exam_id, stage),
  CONSTRAINT fk_subject_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Previous year question papers
CREATE TABLE IF NOT EXISTS pyq_papers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  stage ENUM('single','pre','mains') NOT NULL DEFAULT 'single',
  year INT NOT NULL,
  shift VARCHAR(120) NULL,
  duration_minutes INT NOT NULL DEFAULT 60,
  is_free TINYINT(1) NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pyq_exam (exam_id),
  CONSTRAINT fk_pyq_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mock tests the admin builds by hand (Exam > मॉक टेस्ट tab): each has its own questions, any number.
-- An exam stage with at least one of these uses them; otherwise tests are auto-cut from the subjects' question banks.
CREATE TABLE IF NOT EXISTS mock_tests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  stage ENUM('single','pre','mains') NOT NULL DEFAULT 'single',
  title VARCHAR(150) NOT NULL,
  title_en VARCHAR(150) NULL,
  duration_minutes INT NOT NULL DEFAULT 60,
  is_free TINYINT(1) NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_mock_exam (exam_id, stage),
  CONSTRAINT fk_mock_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A question belongs to a subject (auto mock tests), a hand-built mock test OR a PYQ paper.
CREATE TABLE IF NOT EXISTS questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id INT UNSIGNED NULL,
  paper_id INT UNSIGNED NULL,
  mock_id INT UNSIGNED NULL,
  topic VARCHAR(150) NULL,
  question TEXT NOT NULL,
  question_en TEXT NULL,
  option_a_en TEXT NULL, option_b_en TEXT NULL, option_c_en TEXT NULL, option_d_en TEXT NULL,
  explanation_en TEXT NULL,
  single_lang TINYINT(1) NOT NULL DEFAULT 0,
  question_image VARCHAR(500) NULL,
  option_a TEXT NULL, option_a_image VARCHAR(500) NULL,
  option_b TEXT NULL, option_b_image VARCHAR(500) NULL,
  option_c TEXT NULL, option_c_image VARCHAR(500) NULL,
  option_d TEXT NULL, option_d_image VARCHAR(500) NULL,
  correct_option CHAR(1) NOT NULL,
  marks DECIMAL(6,2) NOT NULL DEFAULT 2,
  negative_marks DECIMAL(6,2) NOT NULL DEFAULT 0.5,
  explanation TEXT NULL,
  explanation_image VARCHAR(500) NULL,
  difficulty ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_q_subject (subject_id, sort_order),
  KEY idx_q_paper (paper_id, sort_order),
  CONSTRAINT fk_q_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_q_paper FOREIGN KEY (paper_id) REFERENCES pyq_papers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Discount coupons (shown in the app's home strip while active)
CREATE TABLE IF NOT EXISTS coupons (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  discount_type ENUM('percent','flat') NOT NULL DEFAULT 'percent',
  value DECIMAL(10,2) NOT NULL,
  max_discount DECIMAL(10,2) NULL,        -- cap for percent coupons
  min_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  usage_limit INT NULL,                   -- total uses, NULL = unlimited
  used_count INT NOT NULL DEFAULT 0,
  expires_on DATE NULL,                   -- valid through this date (inclusive)
  description VARCHAR(160) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  coupon_code VARCHAR(40) NULL,
  discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  razorpay_order_id VARCHAR(100) NOT NULL UNIQUE,
  razorpay_payment_id VARCHAR(100) NULL,
  razorpay_signature VARCHAR(255) NULL,
  status ENUM('created','paid','failed') NOT NULL DEFAULT 'created',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TIMESTAMP NULL,
  KEY idx_orders_user (user_id),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_orders_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NOT NULL,
  order_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_enrollment (user_id, exam_id),
  CONSTRAINT fk_enroll_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_enroll_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- kind = mock (exam_id + stage + test_no) or pyq (paper_id)
CREATE TABLE IF NOT EXISTS attempts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NOT NULL,
  kind ENUM('mock','pyq') NOT NULL,
  stage ENUM('single','pre','mains') NOT NULL DEFAULT 'single',
  test_no INT NULL,
  paper_id INT UNSIGNED NULL,
  question_ids JSON NOT NULL,
  answers JSON NOT NULL,
  total_questions INT NOT NULL,
  correct INT NOT NULL,
  wrong INT NOT NULL,
  skipped INT NOT NULL,
  score DECIMAL(8,2) NOT NULL,
  max_score DECIMAL(8,2) NOT NULL,
  time_taken_sec INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_attempts_user (user_id),
  CONSTRAINT fk_attempt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_attempt_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(191) NULL,
  subject VARCHAR(120) NULL,
  payment_id VARCHAR(100) NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
