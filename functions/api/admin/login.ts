// POST /api/admin/login — অ্যাডমিন লগইন
import { json, err, readJson } from '../../lib/http';
import { verifyPassword } from '../../lib/password';
import { createAdminSession, adminCookieHeader } from '../../lib/admin';
import type { Env, AdminRow } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ username?: unknown; password?: unknown }>(request);
  const username = String(body?.username ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  if (!username || !password) return err(400, 'invalid', 'Enter username and password.');
  const admin = await env.DB.prepare('SELECT * FROM admins WHERE username = ?').bind(username).first<AdminRow>();
  if (!admin || !(await verifyPassword(password, admin.password_hash))) {
    return err(401, 'bad_credentials', 'Incorrect username or password.');
  }
  const token = await createAdminSession(env, admin.id);
  return json({ ok: true, admin: { id: admin.id, username: admin.username } }, 200, { 'set-cookie': adminCookieHeader(token) });
};
