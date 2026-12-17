import crypto from 'crypto';

// Encrypts secrets (like the Razorpay key secret) before they go in the database. Key = SHA-256(JWT_SECRET).
const key = () => crypto.createHash('sha256').update(process.env.JWT_SECRET || 'dev-only-secret-change-me-please').digest();

export function seal(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return `enc:${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${enc.toString('base64')}`;
}

/** Returns '' when the value is empty or can't be decrypted (e.g. JWT_SECRET changed). */
export function unseal(value: string | null | undefined): string {
  if (!value || !value.startsWith('enc:')) return '';
  try {
    const [iv, tag, data] = value.slice(4).split('.').map((p) => Buffer.from(p, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch {
    return '';
  }
}
