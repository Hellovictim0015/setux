import crypto from 'crypto';
import { ApiError } from './api';
import { execute, queryOne } from './db';
import { signToken } from './auth';
import { getSettings } from './settings';

// WhatsApp OTP login (Fast2SMS). There is no password and no separate registration:
// a number that logs in for the first time gets an account automatically.

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_MS = 30 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

type UserRow = { id: number; name: string; phone: string; email: string | null; prep_exam: string | null; is_active: number };

export function normalizePhone(raw?: string): string {
  const p = (raw || '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(p)) throw new ApiError('सही 10 अंकों का WhatsApp नंबर डालें');
  return p;
}

/** Fixed test login for Play Store / App Store reviewers: no SMS is sent. Set (or clear to disable) in Admin › Settings. */
async function reviewLogin(phone: string) {
  const s = await getSettings();
  const p = (s.review_phone || '').replace(/\D/g, '').slice(-10);
  const o = (s.review_otp || '').replace(/\D/g, '');
  return p && o.length === 6 && p === phone ? o : null;
}

function hashCode(phone: string, code: string) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET || 'dev-only-secret-change-me-please').update(`${phone}:${code}`).digest('hex');
}

async function sendWhatsAppOtp(phone: string, code: string) {
  const key = process.env.FAST2SMS_API_KEY;
  const messageId = process.env.FAST2SMS_WA_MESSAGE_ID;
  if (!key || !messageId) throw new ApiError('OTP सेवा सेट नहीं है (FAST2SMS_API_KEY / FAST2SMS_WA_MESSAGE_ID)', 500);
  const qs = new URLSearchParams({ authorization: key, message_id: messageId, numbers: phone, variables_values: code });
  let data: { return?: boolean; message?: unknown } | null = null;
  let status = 0;
  try {
    const res = await fetch(`https://www.fast2sms.com/dev/whatsapp?${qs.toString()}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    status = res.status;
    data = await res.json().catch(() => null);
  } catch (e) {
    console.error('Fast2SMS WhatsApp request error:', e instanceof Error ? e.message : e);
  }
  if (!data || data.return !== true) {
    console.error('Fast2SMS WhatsApp failed:', status, JSON.stringify(data));
    throw new ApiError('WhatsApp पर OTP नहीं भेजा जा सका, थोड़ी देर बाद कोशिश करें', 502);
  }
}

/** Step 1: generate an OTP and send it on WhatsApp. */
export async function requestOtp(phoneRaw?: string) {
  const phone = normalizePhone(phoneRaw);
  const now = new Date();
  if (await reviewLogin(phone)) return { sent: true, phone, resend_in: RESEND_MS / 1000, expires_in: OTP_TTL_MS / 1000 };

  const user = await queryOne<{ is_active: number }>('SELECT is_active FROM users WHERE phone = ?', [phone]);
  if (user && !user.is_active) throw new ApiError('यह खाता बंद है, सपोर्ट से संपर्क करें', 403);
  if (!user && (await getSettings()).registration_open === '0') throw new ApiError('अभी नए यूज़र का प्रवेश बंद है', 403);

  const last = await queryOne<{ created_at: Date }>('SELECT created_at FROM otp_codes WHERE phone = ? ORDER BY id DESC LIMIT 1', [phone]);
  if (last) {
    const wait = Math.ceil((RESEND_MS - (now.getTime() - new Date(last.created_at).getTime())) / 1000);
    if (wait > 0) throw new ApiError(`${wait} सेकंड बाद दोबारा OTP मँगाएँ`, 429);
  }
  const hourAgo = new Date(now.getTime() - 3600 * 1000);
  const cnt = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM otp_codes WHERE phone = ? AND created_at > ?', [phone, hourAgo]);
  if ((cnt?.n ?? 0) >= MAX_SENDS_PER_HOUR) throw new ApiError('बहुत ज़्यादा OTP माँगे गए, एक घंटे बाद कोशिश करें', 429);

  const code = String(crypto.randomInt(100000, 1000000));
  await execute('DELETE FROM otp_codes WHERE created_at < ?', [new Date(now.getTime() - 24 * 3600 * 1000)]);
  const ins = await execute('INSERT INTO otp_codes (phone, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?)', [
    phone, hashCode(phone, code), new Date(now.getTime() + OTP_TTL_MS), now,
  ]);
  try {
    await sendWhatsAppOtp(phone, code);
  } catch (e) {
    await execute('DELETE FROM otp_codes WHERE id = ?', [ins.insertId]);
    throw e;
  }
  return { sent: true, phone, resend_in: RESEND_MS / 1000, expires_in: OTP_TTL_MS / 1000 };
}

/** Checks the OTP for a phone (the reviewer number accepts its fixed OTP). Throws ApiError when wrong/expired. Returns true for the reviewer login. */
async function checkOtp(phone: string, code: string): Promise<boolean> {
  if (code.length !== 6) throw new ApiError('6 अंकों का OTP डालें');
  const fixed = await reviewLogin(phone);
  if (fixed) {
    // reviewer account: the fixed OTP is accepted every time (and never for any other number)
    const x = Buffer.from(hashCode(phone, code));
    const y = Buffer.from(hashCode(phone, fixed));
    if (!crypto.timingSafeEqual(x, y)) throw new ApiError('OTP गलत है', 401);
  } else {
    const row = await queryOne<{ id: number; code_hash: string; attempts: number }>(
      'SELECT id, code_hash, attempts FROM otp_codes WHERE phone = ? AND used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1',
      [phone, new Date()],
    );
    if (!row || row.attempts >= MAX_ATTEMPTS) throw new ApiError('OTP एक्सपायर हो गया है, नया OTP मँगाएँ', 401);

    const a = Buffer.from(hashCode(phone, code));
    const b = Buffer.from(row.code_hash);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      await execute('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]);
      throw new ApiError('OTP गलत है', 401);
    }
    // one-time use (also guards against two parallel requests with the same OTP)
    const used = await execute('UPDATE otp_codes SET used = 1 WHERE id = ? AND used = 0', [row.id]);
    if (used.affectedRows !== 1) throw new ApiError('OTP पहले ही इस्तेमाल हो चुका है, नया OTP मँगाएँ', 401);
  }
  return !!fixed;
}

/** Step 2: check the OTP, then log in (creating the account on first login). */
export async function verifyOtp(phoneRaw?: string, codeRaw?: string) {
  const phone = normalizePhone(phoneRaw);
  const code = (codeRaw || '').replace(/\D/g, '');
  const fixed = await checkOtp(phone, code);

  let u = await queryOne<UserRow>('SELECT id, name, phone, email, prep_exam, is_active FROM users WHERE phone = ?', [phone]);
  let isNew = false;
  if (!u) {
    if (!fixed && (await getSettings()).registration_open === '0') throw new ApiError('अभी नए यूज़र का प्रवेश बंद है', 403);
    const res = await execute('INSERT INTO users (name, phone) VALUES (?, ?)', [fixed ? 'Review User' : 'SetuX यूज़र', phone]);
    u = { id: res.insertId, name: fixed ? 'Review User' : 'SetuX यूज़र', phone, email: null, prep_exam: null, is_active: 1 };
    isNew = true;
  }
  if (!u.is_active) throw new ApiError('यह खाता बंद है, सपोर्ट से संपर्क करें', 403);
  return {
    token: await signToken({ sub: String(u.id), role: 'user' }),
    user: { id: u.id, name: u.name, phone: u.phone, email: u.email, prep_exam: u.prep_exam },
    is_new: isNew,
  };
}


/** Account deletion, step 1: OTP only for numbers that really have an account (no SMS is wasted on others; the page answers the same either way). */
export async function requestDeleteOtp(phoneRaw?: string) {
  const phone = normalizePhone(phoneRaw);
  const u = await queryOne<{ id: number }>("SELECT id FROM users WHERE phone = ? AND is_active = 1", [phone]);
  if (!u) return { phone };
  await requestOtp(phone);
  return { phone };
}

/**
 * Account deletion, step 2: after the OTP is verified the account is erased: test history, enrolments and assigned exams are deleted
 * and the profile is anonymised. Payment records (orders) are kept without personal details because tax/accounting rules require it.
 */
export async function deleteAccountWithOtp(phoneRaw?: string, codeRaw?: string) {
  const phone = normalizePhone(phoneRaw);
  const code = (codeRaw || '').replace(/\D/g, '');
  await checkOtp(phone, code);
  const u = await queryOne<{ id: number }>('SELECT id FROM users WHERE phone = ?', [phone]);
  if (!u) throw new ApiError('इस नंबर पर कोई खाता नहीं मिला', 404);
  await execute('DELETE FROM attempts WHERE user_id = ?', [u.id]);
  await execute('DELETE FROM user_exams WHERE user_id = ?', [u.id]);
  await execute('DELETE FROM enrollments WHERE user_id = ?', [u.id]);
  await execute('DELETE FROM otp_codes WHERE phone = ?', [phone]);
  await execute("UPDATE users SET name = 'Deleted user', phone = ?, email = NULL, password_hash = NULL, prep_exam = NULL, is_active = 0 WHERE id = ?", [`deleted-${u.id}`, u.id]);
  return { deleted: true };
}
