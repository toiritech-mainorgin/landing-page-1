// GET /api/admin/me — লগইন করা অ্যাডমিন
import { json } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  return json({ ok: true, admin: { id: auth.admin.id, username: auth.admin.username } });
};
