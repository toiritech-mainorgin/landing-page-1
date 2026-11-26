// /api/admin/media — ছবি আপলোড (chunked base64 প্রোটোকল: start → chunk… → finish)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ op?: string; id?: string; data?: string; mime?: string }>(request);
  if (!body?.op) return err(400, 'bad_op', 'Missing op.');

  if (body.op === 'start') {
    const id = 'm' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
    await env.DB.prepare('INSERT INTO media (id) VALUES (?)').bind(id).run();
    return json({ ok: true, id });
  }
  const id = String(body.id || '');
  if (!id) return err(400, 'bad_id', 'Missing media id.');

  if (body.op === 'chunk') {
    const data = String(body.data || '');
    if (!data || data.length > 60000) return err(400, 'bad_chunk', 'Bad data.');
    const row = await env.DB.prepare('SELECT COALESCE(MAX(idx), -1) AS m FROM media_chunks WHERE media_id = ?').bind(id).first<{ m: number }>();
    await env.DB.prepare('INSERT INTO media_chunks (media_id, idx, data) VALUES (?, ?, ?)').bind(id, (row?.m ?? -1) + 1, data).run();
    return json({ ok: true });
  }
  if (body.op === 'finish') {
    const mime = MIMES.includes(String(body.mime)) ? String(body.mime) : 'image/jpeg';
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM media_chunks WHERE media_id = ?').bind(id).first<{ n: number }>();
    if (!row || row.n === 0) return err(400, 'empty', 'No data received.');
    await env.DB.prepare('UPDATE media SET mime = ? WHERE id = ?').bind(mime, id).run();
    return json({ ok: true, id, url: '/api/media/' + id });
  }
  if (body.op === 'delete') {
    await env.DB.prepare('DELETE FROM media_chunks WHERE media_id = ?').bind(id).run();
    await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return err(400, 'bad_op', 'Unknown op.');
};
