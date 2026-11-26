// GET /api/products — সক্রিয় পণ্যের তালিকা (স্টোরফ্রন্ট)
import { json } from '../lib/http';
import { safeJson } from '../lib/settings';
import type { Env } from '../lib/types';

export interface ProductRow {
  id: string;
  name: string;
  category_id: string;
  price: number;
  old_price: number | null;
  description: string;
  images: string;
  video: string | null;
  sizes: string;
  colors: string;
  variants?: string;
  stock: number;
  featured: number;
  active: number;
  sort_order: number;
  seo_title?: string;
  seo_desc?: string;
  per_kg?: number;
  details?: string;
  img_pos?: string;
  offer_backup?: string | null;
  unit_label?: string;
}

export interface VariantGroup {
  name: string;
  values: string[];
}

const SIZE_NAMES = ['size', 'সাইজ'];
const COLOR_NAMES = ['color', 'colour', 'রঙ'];
export const isSizeName = (n: string) => SIZE_NAMES.includes(String(n || '').trim().toLowerCase());
export const isColorName = (n: string) => COLOR_NAMES.includes(String(n || '').trim().toLowerCase());

// কার্যকর ভেরিয়েন্ট: সংরক্ষিত variants থাকলে সেটাই; না থাকলে পুরনো sizes/colors থেকে Size/Color গ্রুপ
export function effectiveVariants(p: ProductRow): VariantGroup[] {
  const stored = safeJson<unknown>(p.variants ?? '[]', []);
  const clean: VariantGroup[] = [];
  if (Array.isArray(stored)) {
    for (const g of stored) {
      if (!g || typeof g !== 'object') continue;
      const name = String((g as { name?: unknown }).name ?? '').trim();
      const rawVals = (g as { values?: unknown }).values;
      const values = Array.isArray(rawVals) ? rawVals.map((x) => String(x).trim()).filter(Boolean) : [];
      if (name && values.length) clean.push({ name, values });
    }
  }
  if (clean.length) return clean;
  const out: VariantGroup[] = [];
  const sizes = safeJson<string[]>(p.sizes, []);
  const colors = safeJson<string[]>(p.colors, []);
  if (sizes.length) out.push({ name: 'Size', values: sizes });
  if (colors.length) out.push({ name: 'Color', values: colors });
  return out;
}

export function pubProduct(p: ProductRow) {
  const variants = effectiveVariants(p);
  const sizeGroup = variants.filter((g) => isSizeName(g.name))[0];
  const colorGroup = variants.filter((g) => isColorName(g.name))[0];
  return {
    id: p.id,
    name: p.name,
    categoryId: p.category_id,
    price: p.price,
    oldPrice: p.old_price,
    description: p.description,
    images: safeJson<string[]>(p.images, []),
    video: p.video || '',
    variants,
    sizes: sizeGroup ? sizeGroup.values : [],
    colors: colorGroup ? colorGroup.values : [],
    stock: p.stock,
    featured: !!p.featured,
    seoTitle: p.seo_title || '',
    seoDesc: p.seo_desc || '',
    ratingAvg: 0,
    ratingCount: 0,
    perKg: !!p.per_kg,
    unitLabel: p.unit_label || '',
    details: safeJson<string[]>(p.details || '[]', []),
    imgPos: p.img_pos || 'center',
    active: !!p.active,
    order: p.sort_order,
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const res = await env.DB.prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, created_at DESC').all<ProductRow>();
  const products = (res.results ?? []).map(pubProduct);
  try {
    const agg = await env.DB.prepare(
      'SELECT product_id, COUNT(*) AS c, AVG(rating) AS a FROM product_reviews WHERE active = 1 GROUP BY product_id',
    ).all<{ product_id: string; c: number; a: number }>();
    const byId = new Map((agg.results ?? []).map((r) => [r.product_id, r]));
    for (const p of products) {
      const r = byId.get(p.id);
      p.ratingCount = r ? Number(r.c || 0) : 0;
      p.ratingAvg = r ? Math.round(Number(r.a || 0) * 10) / 10 : 0;
    }
  } catch { /* product_reviews not migrated yet — ratings stay empty */ }
  return json({ ok: true, products });
};
