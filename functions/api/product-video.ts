// GET /api/product-video?id=<productId> — প্রোডাক্ট কভার ভিডিও সার্ভ (public)
// ভিডিও D1-তে base64 চাংকে থাকে (product_video_chunks); এখানে জোড়া দিয়ে
// বাইনারি হিসেবে পাঠানো হয়। HTTP Range সমর্থিত (প্লেয়ারের সিক/প্রিলোডের জন্য)।
import { err } from '../lib/http';
import type { Env } from '../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!id) return err(400, 'bad_id', 'Video ID is required.');
  const meta = await env.DB.prepare('SELECT mime, size FROM product_videos WHERE product_id = ?')
    .bind(id)
    .first<{ mime: string; size: number }>();
  if (!meta) return err(404, 'not_found', 'Video not found.');

  const res = await env.DB.prepare('SELECT data FROM product_video_chunks WHERE product_id = ? ORDER BY idx ASC')
    .bind(id)
    .all<{ data: string }>();
  const chunks = res.results ?? [];
  if (!chunks.length) return err(404, 'not_found', 'Video not found.');

  // প্রতিটি চাংক ৬০,০০০ অক্ষর (৪ দিয়ে বিভাজ্য) — আলাদা ডিকোড করে জোড়া দেওয়া নিরাপদ
  const parts: Uint8Array[] = [];
  let total = 0;
  for (const c of chunks) {
    const bin = atob(c.data);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    parts.push(u8);
    total += u8.length;
  }
  const full = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { full.set(p, off); off += p.length; }

  const headers: Record<string, string> = {
    'content-type': meta.mime || 'video/mp4',
    'accept-ranges': 'bytes',
    'cache-control': 'public, max-age=86400',
  };
  const range = request.headers.get('range');
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      const start = m[1] === '' ? 0 : parseInt(m[1], 10);
      const end = m[2] === '' ? total - 1 : Math.min(parseInt(m[2], 10), total - 1);
      if (start <= end && start < total) {
        const slice = full.subarray(start, end + 1);
        headers['content-range'] = `bytes ${start}-${end}/${total}`;
        headers['content-length'] = String(slice.length);
        return new Response(slice, { status: 206, headers });
      }
    }
    headers['content-range'] = `bytes */${total}`;
    return new Response(null, { status: 416, headers });
  }
  headers['content-length'] = String(total);
  return new Response(full, { status: 200, headers });
};
