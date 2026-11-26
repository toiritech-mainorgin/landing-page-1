// GET /api/reviews?product=<id> — কোনো পণ্যের আসল কাস্টমার রিভিউ (পাবলিক)
import { json } from '../lib/http';
import type { Env } from '../lib/types';

interface RevRow { name: string; rating: number; text: string; created_at: string; avatar: string | null }

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const product = (url.searchParams.get('product') || '').slice(0, 80);
  if (!product) return json({ ok: true, reviews: [], count: 0, average: 0 });
  const res = await env.DB.prepare(
    'SELECT pr.name, pr.rating, pr.text, pr.created_at, c.avatar AS avatar FROM product_reviews pr LEFT JOIN customers c ON c.id = pr.customer_id WHERE pr.product_id = ? AND pr.active = 1 ORDER BY pr.id DESC LIMIT 50'
  ).bind(product).all<RevRow>();
  const rows = res.results ?? [];
  const avg = rows.length ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 10) / 10 : 0;
  return json({
    ok: true,
    count: rows.length,
    average: avg,
    reviews: rows.map((r) => ({ name: r.name, rating: r.rating, text: r.text, createdAt: r.created_at, avatar: r.avatar || '' })),
  });
};
