// /api/admin/logo — ব্র্যান্ড লোগো আপলোড (chunked base64) ও মুছে ফেলা
// ফন্ট আপলোডের মতোই প্রোটোকল: {op:'start'} → {op:'chunk', data}... → {op:'finish', name, mime}
import { json, err } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { setSettings } from '../../lib/settings';
import type { Env } from '../../lib/types';

const MAX_BYTES = 200 * 1024 * 1024; // কার্যত কোনো লিমিট নেই — chunked স্টোরেজ
const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  gif: 'image/gif',
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  let body: { op?: string; data?: string; name?: string; mime?: string; size?: number; ext?: string };
  try { body = (await request.json()) as typeof body; } catch { return err(400, 'bad_json', 'Bad request.'); }

  if (body.op === 'start') {
    const ext = String(body.ext || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const mime = MIME_BY_EXT[ext];
    if (!mime) return err(400, 'bad_type', 'Only PNG, JPG, SVG or WebP logo files are allowed.');
    const size = Number(body.size) || 0;
    if (!size) return err(400, 'bad_size', 'Missing file size.');
    await env.DB.prepare('DELETE FROM logo_chunks').run();
    return json({ ok: true, mime });
  }
  if (body.op === 'chunk') {
    const data = String(body.data || '');
    if (!data || data.length > 60000) return err(400, 'bad_chunk', 'Bad data.');
    const row = await env.DB.prepare('SELECT COALESCE(MAX(idx), -1) AS m FROM logo_chunks').first<{ m: number }>();
    await env.DB.prepare('INSERT INTO logo_chunks (idx, data) VALUES (?, ?)').bind((row?.m ?? -1) + 1, data).run();
    return json({ ok: true });
  }
  if (body.op === 'finish') {
    const name = String(body.name || 'logo').slice(0, 80);
    const mime = String(body.mime || '');
    if (!Object.values(MIME_BY_EXT).includes(mime)) return err(400, 'bad_type', 'Logo file type is not valid.');
    const row = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(data)), 0) AS len FROM logo_chunks').first<{ n: number; len: number }>();
    if (!row || row.n === 0) return err(400, 'no_data', 'Logo data not found — please upload again.');
    const approxBytes = Math.floor(row.len * 0.75);
    if (approxBytes > MAX_BYTES) {
      await env.DB.prepare('DELETE FROM logo_chunks').run();
      return err(400, 'too_big', 'File is too large.');
    }
    await setSettings(env, { logo_name: name, logo_mime: mime, logo_size: String(approxBytes) });
    return json({ ok: true, name });
  }
  return err(400, 'bad_op', 'Bad request.');
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  await env.DB.prepare('DELETE FROM logo_chunks').run();
  await setSettings(env, { logo_name: '', logo_mime: '', logo_size: '' });
  return json({ ok: true });
};
