// POST /api/admin/logout
import { json } from '../../lib/http';
import { destroyAdminSession, clearAdminCookieHeader } from '../../lib/admin';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  await destroyAdminSession(env, request);
  return json({ ok: true }, 200, { 'set-cookie': clearAdminCookieHeader() });
};
