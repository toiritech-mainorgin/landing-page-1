// /api/admin/products — GET: সব পণ্য • POST: নতুন পণ্য (অ্যাডমিন)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { pubProduct, isSizeName, isColorName, type ProductRow, type VariantGroup } from '../products';
import type { Env } from '../../lib/types';

export interface ProductInput {
  name?: unknown;
  categoryId?: unknown;
  price?: unknown;
  oldPrice?: unknown;
  description?: unknown;
  images?: unknown;
  sizes?: unknown;
  colors?: unknown;
  variants?: unknown;
  perKg?: unknown;
  unitLabel?: unknown;
  details?: unknown;
  imgPos?: unknown;
  stock?: unknown;
  featured?: unknown;
  active?: unknown;
  order?: unknown;
  seoTitle?: unknown;
  seoDesc?: unknown;
}

export function parseProductInput(body: ProductInput, existing?: ProductRow) {
  const name = String(body.name ?? existing?.name ?? '').trim();
  if (name.length < 2) return { error: 'Please enter the product name (at least 2 characters).' };
  const price = Math.floor(Number(body.price ?? existing?.price ?? 0));
  if (!price || price < 1) return { error: 'Please enter a valid price.' };
  const oldRaw = body.oldPrice === undefined ? existing?.old_price ?? null : body.oldPrice;
  const oldPrice = oldRaw === null || oldRaw === '' ? null : Math.floor(Number(oldRaw)) || null;
  const strArr = (v: unknown, fb: string | undefined): string => {
    if (Array.isArray(v)) return JSON.stringify(v.map((x) => String(x).trim()).filter(Boolean).slice(0, 12));
    return fb ?? '[]';
  };
  // ভেরিয়েন্ট: body.variants অ্যারে এলে সেটাই ক্যানোনিকাল — Size/রঙ গ্রুপ থেকে sizes/colors ডেরাইভ হয়।
  // variants না এলে পুরনো আচরণ: sizes/colors যেমন ছিল, variants কলাম অপরিবর্তিত।
  let variants: string;
  let sizes: string;
  let colors: string;
  if (Array.isArray(body.variants)) {
    const groups: VariantGroup[] = [];
    for (const g of body.variants.slice(0, 6)) {
      if (!g || typeof g !== 'object') continue;
      const gname = String((g as { name?: unknown }).name ?? '').trim().slice(0, 40);
      const rawVals = (g as { values?: unknown }).values;
      const values = Array.isArray(rawVals) ? rawVals.map((x) => String(x).trim()).filter(Boolean).slice(0, 12) : [];
      if (!gname || !values.length) continue;
      groups.push({ name: gname, values });
    }
    variants = JSON.stringify(groups);
    const sg = groups.filter((g) => isSizeName(g.name))[0];
    const cg = groups.filter((g) => isColorName(g.name))[0];
    sizes = JSON.stringify(sg ? sg.values : []);
    colors = JSON.stringify(cg ? cg.values : []);
  } else {
    variants = existing?.variants ?? '[]';
    sizes = strArr(body.sizes, existing?.sizes);
    colors = strArr(body.colors, existing?.colors);
  }
  return {
    values: {
      name,
      category_id: String(body.categoryId ?? existing?.category_id ?? '').slice(0, 60),
      price,
      old_price: oldPrice,
      description: String(body.description ?? existing?.description ?? '').slice(0, 4000),
      images: strArr(body.images, existing?.images),
      sizes,
      colors,
      variants,
      per_kg: body.unitLabel !== undefined ? (String(body.unitLabel).trim() === 'কেজি' ? 1 : 0) : body.perKg === undefined ? existing?.per_kg ?? 0 : body.perKg ? 1 : 0,
      unit_label: String(body.unitLabel ?? existing?.unit_label ?? '').trim().slice(0, 20),
      details: strArr(body.details, existing?.details),
      img_pos: String(body.imgPos ?? existing?.img_pos ?? 'center').slice(0, 30),
      stock: Math.max(0, Math.floor(Number(body.stock ?? existing?.stock ?? 99))),
      featured: body.featured === undefined ? existing?.featured ?? 0 : body.featured ? 1 : 0,
      active: body.active === undefined ? existing?.active ?? 1 : body.active ? 1 : 0,
      sort_order: Math.floor(Number(body.order ?? existing?.sort_order ?? 0)),
      seo_title: String(body.seoTitle ?? existing?.seo_title ?? '').slice(0, 200),
      seo_desc: String(body.seoDesc ?? existing?.seo_desc ?? '').slice(0, 400),
    },
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const res = await env.DB.prepare('SELECT * FROM products ORDER BY sort_order ASC, created_at DESC').all<ProductRow>();
  return json({ ok: true, products: (res.results ?? []).map(pubProduct) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<ProductInput & { id?: unknown }>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const parsed = parseProductInput(body);
  if (!parsed.values) return err(400, 'invalid_product', parsed.error || 'Invalid data.');
  const v = parsed.values;
  let id = String(body.id ?? '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!id) id = 'p-' + Date.now().toString(36);
  const dup = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(id).first();
  if (dup) return err(409, 'duplicate', 'A product with this ID already exists — use another ID.');
  await env.DB.prepare(
    'INSERT INTO products (id, name, category_id, price, old_price, description, images, sizes, colors, variants, stock, featured, active, sort_order, seo_title, seo_desc, per_kg, details, img_pos, unit_label) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(id, v.name, v.category_id, v.price, v.old_price, v.description, v.images, v.sizes, v.colors, v.variants, v.stock, v.featured, v.active, v.sort_order, v.seo_title, v.seo_desc, v.per_kg, v.details, v.img_pos, v.unit_label)
    .run();
  const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<ProductRow>();
  return json({ ok: true, product: row ? pubProduct(row) : null });
};
