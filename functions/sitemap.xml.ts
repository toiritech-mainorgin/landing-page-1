// /sitemap.xml — সব পাবলিক পেজ, ক্যাটাগরি ও প্রোডাক্টের তালিকা (নতুন প্রোডাক্ট যোগ হলেই অটো আপডেট)
import type { Env } from './lib/types';

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const origin = new URL(request.url).origin;
  const today = new Date().toISOString().slice(0, 10);
  const urls: { loc: string; mod: string; pri: string }[] = [
    { loc: origin + '/', mod: today, pri: '1.0' },
    { loc: origin + '/track', mod: today, pri: '0.4' },
    { loc: origin + '/contact', mod: today, pri: '0.4' },
    { loc: origin + '/cart', mod: today, pri: '0.3' },
  ];
  try {
    const prods = await env.DB.prepare('SELECT id, created_at FROM products WHERE active = 1 ORDER BY created_at DESC').all<{ id: string; created_at: string }>();
    for (const p of prods.results ?? []) urls.push({ loc: `${origin}/product?id=${encodeURIComponent(p.id)}`, mod: String(p.created_at || today).slice(0, 10), pri: '0.8' });
    const pages = await env.DB.prepare('SELECT slug FROM pages').all<{ slug: string }>();
    for (const pg of pages.results ?? []) urls.push({ loc: `${origin}/policy?slug=${encodeURIComponent(pg.slug)}`, mod: today, pri: '0.3' });
  } catch { /* আংশিক হলেও বৈধ sitemap যাবে */ }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.mod}</lastmod><priority>${u.pri}</priority></url>`).join('\n') +
    '\n</urlset>';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
