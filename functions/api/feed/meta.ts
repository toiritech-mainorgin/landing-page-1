// GET /api/feed/meta — Meta Catalog (Commerce Manager) scheduled data feed.
// Public CSV in Meta/Google catalog format; Meta fetches it on a schedule so
// catalog / dynamic ads always see current names, prices, stock and photos.
// This landing page sells loose products (by kg) AND combo packages from the
// homepage order form, so the feed carries both: products link to the
// homepage products section, packages to the packages section.
import { getSettings, safeJson } from '../../lib/settings';
import { toCsv } from '../../lib/csv';
import type { Env } from '../../lib/types';

interface FeedProduct {
  id: string;
  name: string;
  price: number;
  old_price: number | null;
  description: string | null;
  images: string;
  stock: number;
}

interface FeedPackage {
  id: string;
  name: string;
  contents: string;
  price: number;
  old_price: number | null;
  description: string | null;
  image: string;
  items: string;
}

function plainText(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 5000);
}

function money(n: number): string {
  return Number(n || 0).toFixed(2) + ' BDT';
}

function absUrl(origin: string, v: string): string {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return origin + s;
  return origin + '/api/media/' + s; // bare media id
}

function firstImage(imagesRaw: string): string {
  const imgs = safeJson<string[]>(imagesRaw, []);
  return Array.isArray(imgs) && imgs.length ? String(imgs[0]) : '';
}

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  const origin = new URL(request.url).origin;
  const settings = await getSettings(env, ['shop_name']);
  const brand = String(settings.shop_name || 'My Shop').trim() || 'My Shop';
  const rows: Record<string, unknown>[] = [];

  const pres = await env.DB.prepare(
    'SELECT id, name, price, old_price, description, images, stock FROM products WHERE active = 1 ORDER BY sort_order ASC, created_at DESC',
  ).all<FeedProduct>();
  const products = pres.results ?? [];
  const imgByProduct = new Map<string, string>();
  for (const p of products) {
    const price = Number(p.price || 0);
    const old = p.old_price === null || p.old_price === undefined ? 0 : Number(p.old_price);
    const onSale = old > price;
    const img = firstImage(p.images);
    imgByProduct.set(p.id, img);
    const stock = Number(p.stock || 0);
    rows.push({
      id: p.id,
      title: p.name,
      description: plainText(p.description || '') || p.name,
      availability: stock > 0 ? 'in stock' : 'out of stock',
      condition: 'new',
      price: money(onSale ? old : price),
      sale_price: onSale ? money(price) : '',
      link: origin + '/#products',
      image_link: absUrl(origin, img),
      brand,
      quantity: stock,
    });
  }

  // Packages are orderable units of their own (homepage order form). They have
  // no stock column of their own (stock lives on the component products), so
  // quantity stays empty; image falls back to the first component product.
  try {
    const kres = await env.DB.prepare(
      'SELECT id, name, contents, price, old_price, description, image, items FROM packages WHERE active = 1 ORDER BY sort_order ASC, created_at DESC',
    ).all<FeedPackage>();
    for (const k of kres.results ?? []) {
      const price = Number(k.price || 0);
      const old = k.old_price === null || k.old_price === undefined ? 0 : Number(k.old_price);
      const onSale = old > price;
      let img = String(k.image || '');
      if (!img) {
        const items = safeJson<{ id?: string }[]>(k.items, []);
        if (Array.isArray(items)) {
          for (const it of items) {
            const candidate = it && it.id ? imgByProduct.get(String(it.id)) : '';
            if (candidate) { img = candidate; break; }
          }
        }
      }
      const descParts = [plainText(k.description || ''), plainText(k.contents || '')].filter(Boolean);
      rows.push({
        id: 'pkg-' + k.id,
        title: k.name,
        description: descParts.join(' — ') || k.name,
        availability: 'in stock',
        condition: 'new',
        price: money(onSale ? old : price),
        sale_price: onSale ? money(price) : '',
        link: origin + '/#packages',
        image_link: absUrl(origin, img),
        brand,
        quantity: '',
      });
    }
  } catch { /* packages table not present — products-only feed */ }

  const csv = toCsv(
    ['id', 'title', 'description', 'availability', 'condition', 'price', 'sale_price', 'link', 'image_link', 'brand', 'quantity'],
    rows,
  );
  return new Response(csv, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'public, max-age=1800' },
  });
};
