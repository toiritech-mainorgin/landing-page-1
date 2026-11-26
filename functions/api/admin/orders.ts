// /api/admin/orders — GET: অর্ডার তালিকা (অ্যাডমিন)
import { json } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { safeJson } from '../../lib/settings';
import type { Env } from '../../lib/types';

interface OrderRow {
  id: number;
  order_no: string;
  name: string;
  phone: string;
  address: string;
  district: string;
  thana: string;
  note: string;
  zone: string;
  items: string;
  subtotal: number;
  delivery: number;
  total: number;
  payment_method: string;
  sender_no: string;
  trx_id: string;
  payment_status: string;
  status: string;
  courier: string;
  consignment_id: string;
  courier_status: string;
  created_at: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const res = await env.DB.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200').all<OrderRow>();
  return json({
    ok: true,
    orders: (res.results ?? []).map((o) => ({
      id: o.id,
      orderNo: o.order_no,
      name: o.name,
      phone: o.phone,
      address: o.address,
      district: o.district || '',
      thana: o.thana || '',
      note: o.note,
      zone: o.zone,
      items: safeJson(o.items, []),
      subtotal: o.subtotal,
      delivery: o.delivery,
      total: o.total,
      paymentMethod: o.payment_method,
      senderNo: o.sender_no,
      trxId: o.trx_id,
      paymentStatus: o.payment_status || 'Unpaid',
      status: o.status,
      courier: o.courier || '',
      consignmentId: o.consignment_id || '',
      courierStatus: o.courier_status || '',
      createdAt: o.created_at,
    })),
  });
};
