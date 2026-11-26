// POST /api/customer/profile — নিজের নাম / ইমেইল / মোবাইল / ছবি আপডেট
import { json, err, readJson, normalizePhone, isValidBdPhone } from '../../lib/http';
import { requireCustomer, publicCustomer, type CustomerRow } from '../../lib/customer';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const me = auth.customer;
  const body = await readJson<{ name?: unknown; email?: unknown; phone?: unknown; avatar?: unknown }>(request);
  const name = String(body?.name ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const phone = normalizePhone(body?.phone);
  const avatar = String(body?.avatar ?? '');
  if (name.length < 3) return err(400, 'invalid_name', 'Please enter your full name.');
  if (!isValidBdPhone(phone)) return err(400, 'invalid_phone', 'Please enter a valid mobile number (01XXXXXXXXX).');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, 'invalid_email', 'Please enter a valid email address, or leave it empty.');
  if (avatar && (!avatar.startsWith('data:image/') || avatar.length > 900000)) {
    return err(400, 'invalid_avatar', 'That photo could not be used — please pick a smaller image.');
  }
  const phoneRow = await env.DB.prepare('SELECT id FROM customers WHERE phone = ? AND id != ?').bind(phone, me.id).first<{ id: number }>();
  if (phoneRow) return err(409, 'phone_taken', 'This mobile number is already used by another account.');
  if (email) {
    const emailRow = await env.DB.prepare('SELECT id FROM customers WHERE email = ? AND id != ?').bind(email, me.id).first<{ id: number }>();
    if (emailRow) return err(409, 'email_taken', 'This email is already used by another account.');
  }
  await env.DB.prepare('UPDATE customers SET name = ?, email = ?, phone = ?, avatar = ? WHERE id = ?')
    .bind(name, email, phone, avatar, me.id)
    .run();
  const fresh = await env.DB.prepare('SELECT * FROM customers WHERE id = ?').bind(me.id).first<CustomerRow>();
  return json({ ok: true, customer: publicCustomer(fresh ?? me) });
};
