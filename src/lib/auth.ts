import { SignJWT, jwtVerify } from 'jose';

export type Role = 'user' | 'admin';
export type TokenPayload = { sub: string; role: Role };

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) {
    if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set (32+ chars)');
  }
  return new TextEncoder().encode(s || 'dev-only-secret-change-me-please');
}

export async function signToken(payload: TokenPayload, expiresIn = '30d'): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secret());
}

export async function verifyToken(token: string | undefined | null): Promise<TokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || (payload.role !== 'user' && payload.role !== 'admin')) return null;
    return { sub: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}
