// GET /api/customer/me — লগইন থাকলে কাস্টমার + তার অর্ডারগুলো (অর্ডার ফোন নম্বর দিয়ে যুক্ত)
import { json } from '../../lib/http';
import { getSessionCustomer, publicCustomer } from '../../lib/customer';
import { safeJson } from '../../lib/settings';
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const customer = await getSessionCustomer(env, request);
  if (!customer) return json({ ok: true, customer: null, orders: [] });
  const res = await env.DB.prepare(
    'SELECT order_no, items, total, status, created_at FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 50'
  )
    .bind(customer.phone)
    .all<{ order_no: string; items: string; total: number; status: string; created_at: string }>();
  return json({
    ok: true,
    customer: publicCustomer(customer),
    orders: (res.results ?? []).map((o) => ({
      orderNo: o.order_no,
      items: safeJson<{ name: string; qty: number }[]>(o.items, []).map((i) => ({ name: i.name, qty: i.qty })),
      total: o.total,
      status: o.status,
      createdAt: o.created_at,
    })),
  });
};
