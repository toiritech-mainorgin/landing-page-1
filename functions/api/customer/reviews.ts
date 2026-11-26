// /api/customer/reviews — কেনা (Delivered) পণ্যের রিভিউ দেওয়া / নিজের রিভিউ দেখা
import { json, err, readJson } from '../../lib/http';
import { requireCustomer } from '../../lib/customer';
import { safeJson } from '../../lib/settings';
import type { Env } from '../../lib/types';

interface OrderItemsRow { items: string }
interface MyReviewRow { id: number; product_id: string; rating: number; text: string; active: number; created_at: string }

async function deliveredProducts(env: Env, phone: string): Promise<{ id: string; name: string }[]> {
  const res = await env.DB.prepare("SELECT items FROM orders WHERE phone = ? AND status = 'Delivered' ORDER BY id DESC LIMIT 50")
    .bind(phone).all<OrderItemsRow>();
  const seen = new Map<string, string>();
  for (const row of res.results ?? []) {
    const items = safeJson<{ id?: string; name?: string }[]>(row.items, []);
    for (const it of items) {
      if (it.id && !seen.has(it.id)) seen.set(it.id, it.name || it.id);
    }
  }
  return [...seen.entries()].map(([id, name]) => ({ id, name }));
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const bought = await deliveredProducts(env, auth.customer.phone);
  const mine = await env.DB.prepare('SELECT * FROM product_reviews WHERE customer_id = ? ORDER BY id DESC')
    .bind(auth.customer.id).all<MyReviewRow>();
  const myByProduct = new Map((mine.results ?? []).map((r) => [r.product_id, r]));
  const reviewable = bought.map((p) => {
    const r = myByProduct.get(p.id);
    return {
      productId: p.id, name: p.name,
      review: r ? { id: r.id, rating: r.rating, text: r.text, active: r.active === 1, createdAt: r.created_at } : null,
    };
  });
  return json({ ok: true, reviewable });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ productId?: unknown; rating?: unknown; text?: unknown }>(request);
  const productId = String(body?.productId ?? '');
  const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating ?? 5))));
  const text = String(body?.text ?? '').trim().slice(0, 1000);
  const bought = await deliveredProducts(env, auth.customer.phone);
  const prod = bought.find((p) => p.id === productId);
  if (!prod) return err(400, 'not_purchased', 'You can review only products you have bought and received.');
  const existing = await env.DB.prepare('SELECT id FROM product_reviews WHERE customer_id = ? AND product_id = ?')
    .bind(auth.customer.id, productId).first<{ id: number }>();
  if (existing) {
    await env.DB.prepare('UPDATE product_reviews SET rating = ?, text = ?, name = ? WHERE id = ?')
      .bind(rating, text, auth.customer.name, existing.id).run();
  } else {
    await env.DB.prepare('INSERT INTO product_reviews (product_id, customer_id, name, rating, text) VALUES (?, ?, ?, ?, ?)')
      .bind(productId, auth.customer.id, auth.customer.name, rating, text).run();
  }
  return json({ ok: true });
};
