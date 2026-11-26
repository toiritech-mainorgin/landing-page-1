// /api/media/:id — আপলোড করা ছবি সার্ভ করা (public, long cache)
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ env, params }) => {
  const id = String(params.id || '');
  if (!id) return new Response('Not found', { status: 404 });
  const meta = await env.DB.prepare('SELECT mime FROM media WHERE id = ?').bind(id).first<{ mime: string }>();
  if (!meta) return new Response('Not found', { status: 404 });
  const rows = await env.DB.prepare('SELECT data FROM media_chunks WHERE media_id = ? ORDER BY idx').bind(id).all<{ data: string }>();
  const parts = rows.results ?? [];
  if (!parts.length) return new Response('Not found', { status: 404 });
  const b64 = parts.map((r) => r.data).join('');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    headers: { 'content-type': meta.mime, 'cache-control': 'public, max-age=31536000, immutable' },
  });
};
