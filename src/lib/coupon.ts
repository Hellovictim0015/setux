import { ApiError } from './api';
import { query, queryOne, Row } from './db';

export const normalizeCode = (v: unknown) => String(v ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);

/** Coupons that can be shown / used right now. */
export async function activeCoupons(limit = 20, offset = 0) {
  return query<Row>(
    `SELECT code, discount_type, value, max_discount, min_amount, description FROM coupons
     WHERE is_active = 1 AND (expires_on IS NULL OR expires_on >= CURDATE()) AND (usage_limit IS NULL OR used_count < usage_limit)
     ORDER BY id DESC LIMIT ? OFFSET ?`,
    [limit, offset],
  );
}

/** Checks a coupon for this user + price and returns the discount. Throws a Hindi ApiError when it can't be used. */
export async function applyCoupon(rawCode: unknown, price: number, userId: number) {
  const code = normalizeCode(rawCode);
  if (!code) throw new ApiError('कूपन कोड डालें');
  const c = await queryOne<Row>(
    `SELECT id, code, discount_type, value, max_discount, min_amount FROM coupons
     WHERE code = ? AND is_active = 1 AND (expires_on IS NULL OR expires_on >= CURDATE()) AND (usage_limit IS NULL OR used_count < usage_limit)`,
    [code],
  );
  if (!c) throw new ApiError('यह कूपन मान्य नहीं है या खत्म हो चुका है');
  if (price < Number(c.min_amount)) throw new ApiError(`यह कूपन ₹${Number(c.min_amount)} या उससे ऊपर की परीक्षा पर चलता है`);
  const used = await queryOne<Row>("SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND coupon_code = ? AND status = 'paid'", [userId, c.code]);
  if (used && Number(used.n) > 0) throw new ApiError('आप यह कूपन पहले इस्तेमाल कर चुके हैं');

  let discount = c.discount_type === 'percent' ? (price * Number(c.value)) / 100 : Number(c.value);
  if (c.discount_type === 'percent' && c.max_discount != null) discount = Math.min(discount, Number(c.max_discount));
  discount = Math.round(Math.min(discount, price - 1) * 100) / 100; // Razorpay needs at least ₹1
  if (discount <= 0) throw new ApiError('इस कूपन से छूट नहीं मिल रही');
  return { code: c.code as string, discount, final: Math.round((price - discount) * 100) / 100 };
}
