import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from './lib/auth';

// Protects every /admin page except /admin/login.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/admin/login')) return NextResponse.next();

  const payload = await verifyToken(req.cookies.get('setux_admin')?.value);
  if (!payload || payload.role !== 'admin') {
    const url = req.nextUrl.clone();
    url.pathname = '/admin/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
