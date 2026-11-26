// /api/favicon — আপলোড করা ফেভিকন সার্ভ করে (ফ্রন্টএন্ড + অ্যাডমিন দুই জায়গাতেই একই আইকন);
// আপলোড না থাকলে ডিফল্ট সবুজ শপিং-ব্যাগ আইকন
import { getSettings } from '../lib/settings';
import type { Env } from '../lib/types';

const DEFAULT_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='20' fill='#0B3D2E'/><path d='M30 40h40l-3.2 32a8 8 0 0 1-8 7.2H41.2a8 8 0 0 1-8-7.2L30 40z' fill='none' stroke='#ffffff' stroke-width='5'/><path d='M38.5 40v-5.5a11.5 11.5 0 0 1 23 0V40' fill='none' stroke='#FFB020' stroke-width='5'/></svg>`;

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const s = await getSettings(env, ['favicon_mime']);
  if (!s.favicon_mime) {
    return new Response(DEFAULT_SVG, {
      headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' },
    });
  }
  const res = await env.DB.prepare('SELECT data FROM favicon_chunks ORDER BY idx').all<{ data: string }>();
  const chunks = res.results ?? [];
  if (!chunks.length) {
    return new Response(DEFAULT_SVG, {
      headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' },
    });
  }
  const b64 = chunks.map((c) => c.data).join('');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    headers: {
      'content-type': s.favicon_mime,
      'cache-control': 'public, max-age=3600',
    },
  });
};
