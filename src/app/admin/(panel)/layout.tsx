import type { Metadata } from 'next';
import AdminSidebar from '@/components/AdminSidebar';
import { requireAdmin } from '@/lib/admin-session';
import { queryOne } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { logoutAction } from '../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'एडमिन', robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const s = await getSettings();
  const unread = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM contact_messages WHERE is_read = 0').catch(() => null);
  return (
    <div className="admin">
      <AdminSidebar appName={s.app_name} logo={s.logo || null} unread={Number(unread?.n ?? 0)} />
      <div className="admin-body">
        <header className="topbar">
          <form action="/admin/exams" method="get" style={{ flex: '0 1 380px', display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 14px', background: '#F4F7F5', border: '1px solid #E3E8E4', borderRadius: 12 }}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5E6A62" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input name="q" aria-label="परीक्षा खोजें" placeholder="परीक्षा खोजें…" style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, minWidth: 0, font: 'inherit', fontSize: 13.5 }} />
          </form>
          <div className="row" style={{ gap: 14 }}>
            <span className="row" style={{ gap: 10 }}>
              <span style={{ width: 40, height: 40, borderRadius: '50%', background: '#45B058', color: '#fff', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{admin.name.slice(0, 1).toUpperCase()}</span>
              <span style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{admin.name}</span>
                <span style={{ fontSize: 11.5, color: '#5E6A62' }}>{admin.role === 'super' ? 'सुपर एडमिन' : 'कंटेंट एडमिन'}</span>
              </span>
            </span>
            <form action={logoutAction} className="inline-form"><button className="btn btn-sm" type="submit">लॉग-आउट</button></form>
          </div>
        </header>
        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
