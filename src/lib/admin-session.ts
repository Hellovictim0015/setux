import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyToken } from './auth';
import { queryOne } from './db';

export const ADMIN_COOKIE = 'setux_admin';

export type AdminUser = { id: number; name: string; email: string; role: 'super' | 'content' };

export async function getAdmin(): Promise<AdminUser | null> {
  const store = await cookies();
  const payload = await verifyToken(store.get(ADMIN_COOKIE)?.value);
  if (!payload || payload.role !== 'admin') return null;
  return queryOne<AdminUser>('SELECT id, name, email, role FROM admins WHERE id = ?', [Number(payload.sub)]);
}

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}
