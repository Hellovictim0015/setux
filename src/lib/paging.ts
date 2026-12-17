import { ApiError } from './api';

/** ?page=1&limit=20 (limit capped). Rows are fetched as limit+1 so has_more needs no COUNT query. */
export function pageParams(req: Request, def = 20, max = 50) {
  const u = new URL(req.url);
  const page = Math.max(1, Math.floor(Number(u.searchParams.get('page') || 1)) || 1);
  const limit = Math.min(max, Math.max(1, Math.floor(Number(u.searchParams.get('limit') || def)) || def));
  return { page, limit, offset: (page - 1) * limit, fetch: limit + 1 };
}

/** Rows fetched with `fetch` (= limit+1) -> the page's items + has_more. */
export function pageOf<T>(rows: T[], p: { page: number; limit: number }) {
  return { items: rows.slice(0, p.limit), page: p.page, limit: p.limit, has_more: rows.length > p.limit };
}

export function requireStage(v: string | null) {
  if (v !== 'single' && v !== 'pre' && v !== 'mains') throw new ApiError('Invalid stage', 400);
  return v;
}
