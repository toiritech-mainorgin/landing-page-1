// POST /api/customer/password — বর্তমান পাসওয়ার্ড যাচাই করে নতুন পাসওয়ার্ড
import { json, err, readJson } from '../../lib/http';
import { requireCustomer } from '../../lib/customer';
import { hashPassword, verifyPassword } from '../../lib/password';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ current?: unknown; next?: unknown }>(request);
  const current = String(body?.current ?? '');
  const next = String(body?.next ?? '');
  if (!(await verifyPassword(current, auth.customer.password_hash))) {
    return err(400, 'wrong_password', 'Your current password is not correct.');
  }
  if (next.length < 6) return err(400, 'weak_password', 'New password must be at least 6 characters.');
  await env.DB.prepare('UPDATE customers SET password_hash = ? WHERE id = ?')
    .bind(await hashPassword(next), auth.customer.id)
    .run();
  return json({ ok: true });
};
