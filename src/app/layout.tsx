import type { Metadata, Viewport } from 'next';
import './globals.css';
import { siteUrl } from '@/lib/seo';

const TITLE = 'SetuX — सरकारी परीक्षा MCQ मॉक टेस्ट';
const DESC = 'SSC, रेलवे, बैंकिंग, UPSC, राज्य PSC — 100 MCQ वाले मॉक टेस्ट, विषयवार सिलेबस, पिछले वर्षों के प्रश्न पत्र और व्याख्या।';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: TITLE, template: '%s | SetuX' },
  description: DESC,
  applicationName: 'SetuX',
  keywords: ['SSC CGL मॉक टेस्ट', 'रेलवे RRB NTPC टेस्ट सीरीज़', 'बैंक PO मॉक टेस्ट', 'UPSC प्रीलिम्स टेस्ट', 'सरकारी परीक्षा MCQ', 'पिछले वर्ष के प्रश्न पत्र', 'online mock test hindi'],
  alternates: { canonical: '/' },
  icons: { icon: '/logo.svg' },
  openGraph: { type: 'website', siteName: 'SetuX', locale: 'hi_IN', title: TITLE, description: DESC, url: '/' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export const viewport: Viewport = { themeColor: '#45B058', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&family=Poppins:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
