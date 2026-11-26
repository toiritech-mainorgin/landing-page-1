// /api/logo — আপলোড করা ব্র্যান্ড লোগো সার্ভ করে (হেডার/ফুটার/ফেভিকনের জন্য)
import { getSettings } from '../lib/settings';
import type { Env } from '../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const s = await getSettings(env, ['logo_mime']);
  if (!s.logo_mime) return new Response('Not found', { status: 404 });
  const res = await env.DB.prepare('SELECT data FROM logo_chunks ORDER BY idx').all<{ data: string }>();
  const chunks = res.results ?? [];
  if (!chunks.length) return new Response('Not found', { status: 404 });
  const b64 = chunks.map((c) => c.data).join('');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    headers: {
      'content-type': s.logo_mime,
      'cache-control': 'public, max-age=86400',
    },
  });
};
