import { handler, ok } from '@/lib/api';
import { activeCoupons } from '@/lib/coupon';
import { pageOf, pageParams } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// Live coupons for the app's offer strip.  GET /api/v1/coupons?page=1&limit=20 -> { coupons, page, limit, has_more }
export const GET = handler(async (req) => {
  const pg = pageParams(req, 20, 50);
  const r = pageOf(await activeCoupons(pg.fetch, pg.offset), pg);
  return ok({ coupons: r.items, page: r.page, limit: r.limit, has_more: r.has_more });
});
