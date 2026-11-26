// /robots.txt — Admin → Marketing & SEO থেকে নিজের মতো লিখে দিলে সেটাই চলবে; না হলে নিরাপদ ডিফল্ট।
import { getSettings } from './lib/settings';
import type { Env } from './lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const origin = new URL(request.url).origin;
  let body = '';
  try {
    const s = await getSettings(env, ['seo_robots']);
    body = String(s.seo_robots || '').trim();
  } catch { /* ডিফল্টে যাবে */ }
  if (!body) {
    body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      'Disallow: /checkout',
      'Disallow: /account',
      '',
      'Sitemap: ' + origin + '/sitemap.xml',
    ].join('\n');
  }
  return new Response(body + '\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
