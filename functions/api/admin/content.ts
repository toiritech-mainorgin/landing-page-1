// /api/admin/content — রিভিউ, FAQ ও পেজ সম্পাদনা (অ্যাডমিন)
// GET: সব কন্টেন্ট • POST: { kind: 'review'|'faq'|'page', op: 'upsert'|'delete', ... }
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const reviews = await env.DB.prepare('SELECT * FROM reviews ORDER BY sort_order ASC, id ASC').all();
  const faqs = await env.DB.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all();
  const pages = await env.DB.prepare('SELECT * FROM pages').all();
  return json({ ok: true, reviews: reviews.results ?? [], faqs: faqs.results ?? [], pages: pages.results ?? [] });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const kind = String(body.kind ?? '');
  const op = String(body.op ?? '');
  const id = Math.floor(Number(body.id ?? 0));

  if (op === 'delete') {
    if (kind === 'review') await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(id).run();
    else if (kind === 'faq') await env.DB.prepare('DELETE FROM faqs WHERE id = ?').bind(id).run();
    else return err(400, 'invalid', 'This type of content cannot be deleted.');
    return json({ ok: true });
  }
  if (op !== 'upsert') return err(400, 'invalid', 'Invalid operation.');

  if (kind === 'review') {
    const name = String(body.name ?? '').trim();
    const text = String(body.text ?? '').slice(0, 600);
    if (name.length < 2) return err(400, 'invalid', 'Please enter the reviewer name.');
    const rating = Math.max(1, Math.min(5, Math.floor(Number(body.rating ?? 5))));
    const active = body.active === false ? 0 : 1;
    const order = Math.floor(Number(body.order ?? 0));
    const city = String((body as any).city ?? '').slice(0, 60);
    if (id) {
      await env.DB.prepare('UPDATE reviews SET name = ?, text = ?, rating = ?, active = ?, sort_order = ?, role = ?, image = ?, city = ? WHERE id = ?')
        .bind(name, text, rating, active, order, String((body as any).role ?? '').slice(0, 80), String((body as any).image ?? '').slice(0, 300), city, id)
        .run();
    } else {
      await env.DB.prepare('INSERT INTO reviews (name, text, rating, active, sort_order, role, image, city) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(name, text, rating, active, order, String((body as any).role ?? '').slice(0, 80), String((body as any).image ?? '').slice(0, 300), city)
        .run();
    }
    return json({ ok: true });
  }
  if (kind === 'faq') {
    const q = String(body.q ?? '').trim();
    const a = String(body.a ?? '').slice(0, 1000);
    if (q.length < 3) return err(400, 'invalid', 'Please enter the question.');
    const active = body.active === false ? 0 : 1;
    const order = Math.floor(Number(body.order ?? 0));
    if (id) {
      await env.DB.prepare('UPDATE faqs SET q = ?, a = ?, active = ?, sort_order = ? WHERE id = ?').bind(q, a, active, order, id).run();
    } else {
      await env.DB.prepare('INSERT INTO faqs (q, a, active, sort_order) VALUES (?, ?, ?, ?)').bind(q, a, active, order).run();
    }
    return json({ ok: true });
  }
  if (kind === 'page') {
    const slug = String(body.slug ?? '').trim();
    if (!['about', 'privacy', 'refund', 'delivery'].includes(slug)) return err(400, 'invalid', 'Invalid page.');
    const title = String(body.title ?? '').trim();
    const text = String(body.body ?? '').slice(0, 10000);
    if (title.length < 2) return err(400, 'invalid', 'Please enter the page title.');
    await env.DB.prepare('INSERT INTO pages (slug, title, body) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, body = excluded.body')
      .bind(slug, title, text)
      .run();
    return json({ ok: true });
  }
  return err(400, 'invalid', 'Invalid content type.');
};
