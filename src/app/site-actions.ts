'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ApiError, USER_COOKIE } from '@/lib/api';
import { deleteAccountWithOtp, requestDeleteOtp, requestOtp, verifyOtp } from '@/lib/user-auth';
import { execute } from '@/lib/db';

async function setUserCookie(token: string) {
  (await cookies()).set(USER_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: (process.env.APP_URL || '').startsWith('https://'), path: '/', maxAge: 60 * 60 * 24 * 30,
  });
}

const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v || '');
  return s.startsWith('/') && !s.startsWith('//') ? s : '/account';
};

// Step 1 of WhatsApp login: send the OTP, then show the OTP box (/login?phone=...).
export async function webSendOtp(fd: FormData) {
  const next = safeNext(fd.get('next'));
  const keepPhone = fd.get('resend') ? `&phone=${encodeURIComponent(String(fd.get('phone') || ''))}` : '';
  let phone = '';
  try {
    phone = (await requestOtp(String(fd.get('phone') || ''))).phone;
  } catch (e) {
    redirect(`/login?error=${encodeURIComponent(e instanceof ApiError ? e.message : 'OTP नहीं भेजा जा सका')}&next=${encodeURIComponent(next)}${keepPhone}`);
  }
  redirect(`/login?phone=${phone}&sent=1&next=${encodeURIComponent(next)}`);
}

// Step 2: check the OTP and log in (first login creates the account).
export async function webVerifyOtp(fd: FormData) {
  const next = safeNext(fd.get('next'));
  const phone = String(fd.get('phone') || '');
  try {
    const r = await verifyOtp(phone, String(fd.get('otp') || ''));
    await setUserCookie(r.token);
  } catch (e) {
    redirect(`/login?phone=${encodeURIComponent(phone)}&error=${encodeURIComponent(e instanceof ApiError ? e.message : 'लॉग-इन नहीं हो सका')}&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function webLogout() {
  (await cookies()).delete(USER_COOKIE);
  redirect('/');
}

export async function sendContact(fd: FormData) {
  const name = String(fd.get('name') || '').trim();
  const message = String(fd.get('message') || '').trim();
  if (!name || message.length < 5) redirect('/contact?error=1');
  await execute('INSERT INTO contact_messages (name, phone, email, subject, payment_id, message) VALUES (?, ?, ?, ?, ?, ?)', [
    name.slice(0, 120), String(fd.get('phone') || '').slice(0, 30) || null, String(fd.get('email') || '').slice(0, 191) || null,
    String(fd.get('subject') || '').slice(0, 120) || null, String(fd.get('payment_id') || '').slice(0, 100) || null, message.slice(0, 5000),
  ]);
  redirect('/contact?sent=1');
}


// ---- Delete my account (/delete-account): phone -> OTP -> confirm ----
const delErr = (m: string, phone = '') => redirect(`/delete-account?error=${encodeURIComponent(m)}${phone ? `&phone=${encodeURIComponent(phone)}&sent=1` : ''}`);

export async function webDeleteSendOtp(fd: FormData) {
  let phone = '';
  try {
    phone = (await requestDeleteOtp(String(fd.get('phone') || ''))).phone;
  } catch (e) {
    delErr(e instanceof ApiError ? e.message : 'OTP नहीं भेजा जा सका');
  }
  redirect(`/delete-account?phone=${phone}&sent=1`);
}

export async function webDeleteAccount(fd: FormData) {
  const phone = String(fd.get('phone') || '');
  if (!fd.get('confirm')) delErr('डिलीट करने के लिए पुष्टि वाला बॉक्स टिक करें', phone);
  try {
    await deleteAccountWithOtp(phone, String(fd.get('otp') || ''));
    (await cookies()).delete(USER_COOKIE);
  } catch (e) {
    delErr(e instanceof ApiError ? e.message : 'अकाउंट डिलीट नहीं हो सका, दोबारा कोशिश करें', phone);
  }
  redirect('/delete-account?done=1');
}
