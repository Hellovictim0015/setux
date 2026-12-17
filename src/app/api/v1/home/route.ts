import { getAuthUser, handler, ok } from '@/lib/api';
import { query } from '@/lib/db';
import { EXAM_CARD_SELECT } from '@/lib/exam';
import { activeCoupons } from '@/lib/coupon';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

// App home in the order set from Admin > Home Page.
/** Exams the admin assigned to this user come first; everything else keeps its normal order. */
const assignedFirst = <T extends { id: number }>(assigned: T[], rest: T[], limit: number) => {
  const ids = new Set(assigned.map((e) => e.id));
  return [...assigned, ...rest.filter((e) => !ids.has(e.id))].slice(0, limit);
};

export const GET = handler(async (req) => {
  const s = await getSettings();
  const user = await getAuthUser(req);
  const assigned = user
    ? await query<{ id: number }>(`${EXAM_CARD_SELECT.replace('FROM exams e', 'FROM user_exams ue JOIN exams e ON e.id = ue.exam_id')} WHERE ue.user_id = ? AND e.is_published = 1 ORDER BY ue.created_at DESC, e.id DESC`, [user.id])
    : [];
  const [featured, categories, homeExams, latest, coupons] = await Promise.all([
    query(`${EXAM_CARD_SELECT} WHERE e.is_published = 1 AND e.is_featured = 1 ORDER BY e.featured_order ASC, e.id DESC LIMIT 10`),
    query(`SELECT c.id, c.name, c.image, c.color, (SELECT COUNT(*) FROM exams e WHERE e.category_id = c.id AND e.is_published = 1) AS exam_count
           FROM categories c WHERE c.is_active = 1 AND c.show_on_home = 1 ORDER BY c.home_order ASC, c.id ASC`),
    query(`${EXAM_CARD_SELECT} WHERE e.is_published = 1 AND e.show_on_home = 1 ORDER BY e.home_order ASC, e.id DESC LIMIT 20`),
    query(`${EXAM_CARD_SELECT} WHERE e.is_published = 1 ORDER BY e.created_at DESC LIMIT 10`),
    activeCoupons(),
  ]);
  return ok({
    app: { name: s.app_name, tagline: s.tagline, logo: s.logo || null, maintenance: s.maintenance === '1', min_app_version: s.min_app_version, play_store_url: s.play_store_url, support_email: s.support_email, support_phone: s.support_phone },
    featured: assignedFirst(assigned, featured as { id: number }[], 10), categories,
    home_exams: assignedFirst(assigned, homeExams as { id: number }[], 20), latest: assignedFirst(assigned, latest as { id: number }[], 10), coupons,
  });
});
