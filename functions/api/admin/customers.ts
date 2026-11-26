// GET /api/admin/customers — registered customers + guest buyers (from orders), merged by phone.
// GET /api/admin/customers?phone=X — that buyer's recent orders.
import { json } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const url = new URL(request.url);
  const phone = (url.searchParams.get('phone') || '').trim();
  if (phone) {
    const res = await env.DB.prepare(
      'SELECT order_no, status, total, payment_method, payment_status, created_at FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 30',
    ).bind(phone).all<{ order_no: string; status: string; total: number; payment_method: string; payment_status: string; created_at: string }>();
    return json({ ok: true, orders: (res.results ?? []).map((o) => ({ orderNo: o.order_no, status: o.status, total: o.total, method: o.payment_method, paymentStatus: o.payment_status, createdAt: o.created_at })) });
  }
  const reg = await env.DB.prepare(
    `SELECT c.id, c.name, c.phone, c.email, c.created_at,
       COUNT(o.id) AS order_count,
       COALESCE(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total ELSE 0 END), 0) AS spent
     FROM customers c
     LEFT JOIN orders o ON o.phone = c.phone
     GROUP BY c.id
     ORDER BY c.id DESC
     LIMIT 200`,
  ).all<{ id: number; name: string; phone: string; email: string; created_at: string; order_count: number; spent: number }>();
  const registered = (reg.results ?? []).map((c) => ({
    id: c.id, name: c.name, phone: c.phone, email: c.email, createdAt: c.created_at,
    orderCount: c.order_count, spent: c.spent, guest: false,
  }));
  const phones = new Set(registered.map((c) => c.phone));
  const guests = await env.DB.prepare(
    `SELECT phone, MAX(name) AS name, COUNT(*) AS order_count,
       COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS spent, MAX(created_at) AS last_order
     FROM orders GROUP BY phone ORDER BY last_order DESC LIMIT 300`,
  ).all<{ phone: string; name: string; order_count: number; spent: number; last_order: string }>();
  const guestRows = (guests.results ?? [])
    .filter((g) => g.phone && !phones.has(g.phone))
    .map((g) => ({ id: 0, name: g.name || 'Guest', phone: g.phone, email: '', createdAt: g.last_order, orderCount: g.order_count, spent: g.spent, guest: true }));
  return json({ ok: true, customers: [...registered, ...guestRows] });
};
