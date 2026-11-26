// POST /api/customer/register — নতুন কাস্টমার অ্যাকাউন্ট (নাম + মোবাইল + পাসওয়ার্ড), সফল হলে সেশন কুকি
import { json, err, readJson, normalizePhone, isValidBdPhone } from '../../lib/http';
import { hashPassword } from '../../lib/password';
import { createCustomerSession, customerCookieHeader, publicCustomer, type CustomerRow } from '../../lib/customer';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ name?: unknown; phone?: unknown; email?: unknown; password?: unknown }>(request);
  const name = String(body?.name ?? '').trim();
  const phone = normalizePhone(body?.phone);
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  if (name.length < 3) return err(400, 'invalid_name', 'Please enter your full name.');
  if (!isValidBdPhone(phone)) return err(400, 'invalid_phone', 'Please enter a valid mobile number (01XXXXXXXXX).');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, 'invalid_email', 'Please enter a valid email address, or leave it empty.');
  if (password.length < 6) return err(400, 'weak_password', 'Password must be at least 6 characters.');

  const existing = await env.DB.prepare('SELECT id FROM customers WHERE phone = ?').bind(phone).first<{ id: number }>();
  if (existing) return err(409, 'phone_taken', 'An account with this mobile number already exists. Please sign in.');

  const passwordHash = await hashPassword(password);
  const ins = await env.DB.prepare('INSERT INTO customers (name, phone, email, password_hash) VALUES (?, ?, ?, ?)')
    .bind(name, phone, email, passwordHash)
    .run();
  const customer = await env.DB.prepare('SELECT * FROM customers WHERE id = ?')
    .bind(ins.meta.last_row_id)
    .first<CustomerRow>();
  if (!customer) return err(500, 'register_failed', 'Could not create the account. Please try again.');
  const token = await createCustomerSession(env, customer.id);
  return json({ ok: true, customer: publicCustomer(customer) }, 200, { 'set-cookie': customerCookieHeader(token) });
};
