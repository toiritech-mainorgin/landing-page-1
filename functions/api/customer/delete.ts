// POST /api/customer/delete — পাসওয়ার্ড নিশ্চিত করে নিজের অ্যাকাউন্ট মুছে ফেলা (অর্ডার হিস্ট্রি দোকানের রেকর্ডে থেকে যায়)
import { json, err, readJson } from '../../lib/http';
import { requireCustomer, clearCustomerCookieHeader } from '../../lib/customer';
import { verifyPassword } from '../../lib/password';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ password?: unknown }>(request);
  const password = String(body?.password ?? '');
  if (!(await verifyPassword(password, auth.customer.password_hash))) {
    return err(400, 'wrong_password', 'Your password is not correct — the account was not deleted.');
  }
  const id = auth.customer.id;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM customer_sessions WHERE customer_id = ?').bind(id),
    env.DB.prepare('DELETE FROM customer_addresses WHERE customer_id = ?').bind(id),
    env.DB.prepare('DELETE FROM customers WHERE id = ?').bind(id),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': clearCustomerCookieHeader() });
};
