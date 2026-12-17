import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from './auth';
import { queryOne } from './db';

export const USER_COOKIE = 'setux_user';
export type ApiUser = { id: number; name: string; phone: string; email: string | null; prep_exam: string | null };

export function ok(data: unknown, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

export class ApiError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

async function userFromToken(token: string | null | undefined): Promise<ApiUser | null> {
  const payload = await verifyToken(token);
  if (!payload || payload.role !== 'user') return null;
  return queryOne<ApiUser>('SELECT id, name, phone, email, prep_exam FROM users WHERE id = ? AND is_active = 1', [Number(payload.sub)]);
}

/** App sends "Authorization: Bearer <token>", the website uses the login cookie. */
export async function getAuthUser(req: Request): Promise<ApiUser | null> {
  const header = req.headers.get('authorization') || '';
  if (header.startsWith('Bearer ')) return userFromToken(header.slice(7));
  return userFromToken((await cookies()).get(USER_COOKIE)?.value);
}

/** For website server components / actions. */
export async function getWebUser(): Promise<ApiUser | null> {
  return userFromToken((await cookies()).get(USER_COOKIE)?.value);
}

export async function requireUser(req: Request): Promise<ApiUser> {
  const user = await getAuthUser(req);
  if (!user) throw new ApiError('कृपया दोबारा लॉग-इन करें', 401);
  return user;
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError('Invalid JSON body', 400);
  }
}

export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return fail(e.message, e.status);
      console.error(e);
      return fail('सर्वर में गड़बड़ी, दोबारा कोशिश करें', 500);
    }
  };
}

export function toId(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError('Invalid id', 400);
  return n;
}
