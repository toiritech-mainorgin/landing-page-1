// /api/admin/product-reviews — কাস্টমারের পণ্য-রিভিউ মডারেশন (দেখানো/লুকানো/মোছা)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

interface Row { id: number; product_id: string; name: string; rating: number; text: string; active: number; created_at: string }

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const res = await env.DB.prepare('SELECT * FROM product_reviews ORDER BY id DESC LIMIT 100').all<Row>();
  return json({
    ok: true,
    reviews: (res.results ?? []).map((r) => ({
      id: r.id, productId: r.product_id, name: r.name, rating: r.rating,
      text: r.text, active: r.active === 1, createdAt: r.created_at,
    })),
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ op?: unknown; id?: unknown }>(request);
  const id = Number(body?.id ?? 0);
  const op = String(body?.op ?? '');
  if (op === 'delete') {
    await env.DB.prepare('DELETE FROM product_reviews WHERE id = ?').bind(id).run();
  } else if (op === 'toggle') {
    await env.DB.prepare('UPDATE product_reviews SET active = 1 - active WHERE id = ?').bind(id).run();
  } else {
    return err(400, 'bad_op', 'Unknown operation.');
  }
  return json({ ok: true });
};
