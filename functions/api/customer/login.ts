// POST /api/customer/login — মোবাইল নম্বর বা ইমেইল + পাসওয়ার্ড দিয়ে সাইন ইন
import { json, err, readJson, normalizePhone, isValidBdPhone } from '../../lib/http';
import { verifyPassword } from '../../lib/password';
import { createCustomerSession, customerCookieHeader, publicCustomer, type CustomerRow } from '../../lib/customer';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ identifier?: unknown; password?: unknown }>(request);
  const identifier = String(body?.identifier ?? '').trim();
  const password = String(body?.password ?? '');
  if (!identifier || !password) return err(400, 'missing_fields', 'Please enter your mobile number or email and your password.');

  const phone = normalizePhone(identifier);
  let customer: CustomerRow | null = null;
  if (isValidBdPhone(phone)) {
    customer = await env.DB.prepare('SELECT * FROM customers WHERE phone = ?').bind(phone).first<CustomerRow>();
  } else {
    customer = await env.DB.prepare('SELECT * FROM customers WHERE email = ?').bind(identifier.toLowerCase()).first<CustomerRow>();
  }
  if (!customer || !(await verifyPassword(password, customer.password_hash))) {
    return err(401, 'invalid_credentials', 'Mobile/email or password did not match. Please try again.');
  }
  const token = await createCustomerSession(env, customer.id);
  return json({ ok: true, customer: publicCustomer(customer) }, 200, { 'set-cookie': customerCookieHeader(token) });
};
