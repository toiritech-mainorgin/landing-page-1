// /api/admin/products/video — প্রোডাক্ট কভার ভিডিওর চাংক-আপলোড (অ্যাডমিন)
// POST {productId, mime, start?, startIdx?, chunks[], final?, size?}
//   start=true হলে আগের ভিডিও মুছে নতুন শুরু; chunks পরপর জমা হয়;
//   final=true হলে মেটা লিখে products.video-তে সার্ভিং URL বসে।
// DELETE ?id=<productId> — ভিডিও সম্পূর্ণ মোছা।
import { json, err, readJson } from '../../../lib/http';
import { requireAdmin } from '../../../lib/admin';
import type { Env } from '../../../lib/types';

const CHUNK = 60_000;
const MAX_B64 = 56_000_000; // ≈ ৪০MB বাইনারি
const MIMES = ['video/mp4', 'video/webm'];

interface VideoBody {
  productId?: string;
  mime?: string;
  start?: boolean;
  startIdx?: number;
  chunks?: string[];
  final?: boolean;
  size?: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<VideoBody>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const pid = String(body.productId ?? '').trim();
  if (!pid) return err(400, 'bad_id', 'Product ID is required.');
  const prod = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(pid).first();
  if (!prod) return err(404, 'not_found', 'Product not found.');

  if (body.start) {
    const mime = String(body.mime ?? '');
    if (!MIMES.includes(mime)) return err(400, 'bad_mime', 'Only MP4 or WebM videos are allowed.');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM product_video_chunks WHERE product_id = ?').bind(pid),
      env.DB.prepare('DELETE FROM product_videos WHERE product_id = ?').bind(pid),
    ]);
    await env.DB.prepare('INSERT INTO product_videos (product_id, mime, size) VALUES (?, ?, 0)')
      .bind(pid, mime)
      .run();
    return json({ ok: true, started: true });
  }

  const chunks = Array.isArray(body.chunks) ? body.chunks : [];
  const startIdx = Math.max(0, Math.floor(Number(body.startIdx) || 0));
  // মোট সাইজ যাচাই (আগের চাংক + নতুন)
  const existing = await env.DB.prepare('SELECT COUNT(*) AS n FROM product_video_chunks WHERE product_id = ?')
    .bind(pid)
    .first<{ n: number }>();
  const totalAfter = ((existing?.n ?? 0) + chunks.length) * CHUNK;
  if (totalAfter > MAX_B64 + CHUNK) return err(413, 'too_large', 'Video too large — use a video under 40MB.');

  const stmts = chunks.map((data, i) =>
    env.DB.prepare('INSERT OR REPLACE INTO product_video_chunks (product_id, idx, data) VALUES (?, ?, ?)')
      .bind(pid, startIdx + i, String(data))
  );
  if (stmts.length) await env.DB.batch(stmts);

  if (body.final) {
    const size = Math.max(0, Math.floor(Number(body.size) || 0));
    await env.DB.prepare('UPDATE product_videos SET size = ? WHERE product_id = ?').bind(size, pid).run();
    await env.DB.prepare("UPDATE products SET video = ? WHERE id = ?")
      .bind('/api/product-video?id=' + encodeURIComponent(pid), pid)
      .run();
    return json({ ok: true, done: true });
  }
  return json({ ok: true, received: chunks.length });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const pid = new URL(request.url).searchParams.get('id') || '';
  if (!pid) return err(400, 'bad_id', 'Product ID is required.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM product_video_chunks WHERE product_id = ?').bind(pid),
    env.DB.prepare('DELETE FROM product_videos WHERE product_id = ?').bind(pid),
    env.DB.prepare("UPDATE products SET video = '' WHERE id = ?").bind(pid),
  ]);
  return json({ ok: true });
};
