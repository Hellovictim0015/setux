import type { MetadataRoute } from 'next';
import { query, Row } from '@/lib/db';
import { siteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const fixed: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/exams`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/pyq`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/contact`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/delete-account`, changeFrequency: 'yearly' as const, priority: 0.2 },
    ...['privacy', 'terms', 'refund', 'payment', 'contact'].map((p) => ({ url: `${base}/policy/${p}`, changeFrequency: 'yearly' as const, priority: 0.2 })),
  ];
  try {
    const [exams, cats] = await Promise.all([
      query<Row>('SELECT slug, updated_at FROM exams WHERE is_published = 1 AND slug IS NOT NULL ORDER BY id DESC'),
      query<Row>('SELECT slug FROM categories WHERE is_active = 1 AND slug IS NOT NULL'),
    ]);
    return [
      ...fixed,
      ...cats.map((c) => ({ url: `${base}/exams?category=${c.slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
      ...exams.map((e) => ({ url: `${base}/exams/${e.slug}`, lastModified: e.updated_at ? new Date(e.updated_at) : undefined, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ];
  } catch {
    return fixed;
  }
}
