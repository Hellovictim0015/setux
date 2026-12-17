'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon, { I } from './Icon';
import Logo from './Logo';

const LINKS = [
  { href: '/admin', label: 'डैशबोर्ड', icon: I.dash },
  { href: '/admin/home-manage', label: 'होम पेज मैनेजमेंट', icon: I.home },
  { href: '/admin/categories', label: 'श्रेणियाँ', icon: I.grid },
  { href: '/admin/exams', label: 'परीक्षाएँ', icon: I.book, also: ['/admin/subjects', '/admin/questions'] },
  { href: '/admin/pyq', label: 'PYQ प्रश्न पत्र', icon: I.file },
  { href: '/admin/coupons', label: 'कूपन कोड', icon: I.card },
  { href: '/admin/orders', label: 'ऑर्डर / भुगतान', icon: I.card },
  { href: '/admin/users', label: 'यूज़र', icon: I.users },
  { href: '/admin/messages', label: 'संदेश', icon: I.mail },
  { href: '/admin/settings', label: 'सेटिंग', icon: I.gear },
];

export default function AdminSidebar({ appName, logo, unread }: { appName: string; logo: string | null; unread: number }) {
  const path = usePathname();
  return (
    <aside className="side">
      <Link href="/admin" style={{ padding: '0 8px' }}>
        <Logo box={40} dark={false} text={19} name={appName} logoUrl={logo} />
      </Link>
      <nav aria-label="एडमिन मेनू">
        {LINKS.map((l) => {
          const on = l.href === '/admin' ? path === '/admin' : path.startsWith(l.href) || (l.also || []).some((a) => path.startsWith(a));
          return (
            <Link key={l.href} href={l.href} className={on ? 'on' : undefined}>
              <Icon d={l.icon} />
              {l.label}
              {l.href === '/admin/messages' && unread > 0 && <span className="badge badge-red" style={{ marginLeft: 'auto' }}>{unread}</span>}
            </Link>
          );
        })}
      </nav>
      <div style={{ marginTop: 'auto', background: '#E7F6EB', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>वेबसाइट देखें</span>
        <span style={{ fontSize: 11.5, color: '#5E6A62', lineHeight: 1.5 }}>बदलाव सेव होते ही ऐप और वेबसाइट में दिखेंगे।</span>
        <a href="/" target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 600 }}>वेबसाइट खोलें →</a>
      </div>
    </aside>
  );
}
