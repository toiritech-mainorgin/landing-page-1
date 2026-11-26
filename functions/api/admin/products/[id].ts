// /api/admin/products/:id — PUT: আপডেট • DELETE: মুছে ফেলা (অ্যাডমিন)
import { json, err, readJson } from '../../../lib/http';
import { requireAdmin } from '../../../lib/admin';
import { pubProduct, type ProductRow } from '../../products';
import { parseProductInput, type ProductInput } from '../products';
import type { Env } from '../../../lib/types';

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<ProductRow>();
  if (!existing) return err(404, 'not_found', 'Product not found.');
  const body = await readJson<ProductInput>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const parsed = parseProductInput(body, existing);
  if (!parsed.values) return err(400, 'invalid_product', parsed.error || 'Invalid data.');
  const v = parsed.values;
  await env.DB.prepare(
    'UPDATE products SET name = ?, category_id = ?, price = ?, old_price = ?, description = ?, images = ?, sizes = ?, colors = ?, variants = ?, stock = ?, featured = ?, active = ?, sort_order = ?, seo_title = ?, seo_desc = ?, per_kg = ?, details = ?, img_pos = ?, unit_label = ? WHERE id = ?'
  )
    .bind(v.name, v.category_id, v.price, v.old_price, v.description, v.images, v.sizes, v.colors, v.variants, v.stock, v.featured, v.active, v.sort_order, v.seo_title, v.seo_desc, v.per_kg, v.details, v.img_pos, v.unit_label, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<ProductRow>();
  return json({ ok: true, product: row ? pubProduct(row) : null });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(id).first();
  if (!existing) return err(404, 'not_found', 'Product not found.');
  await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  return json({ ok: true });
};
