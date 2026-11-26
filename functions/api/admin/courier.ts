// /api/admin/courier — POST: অর্ডার কুরিয়ারে পাঠান · GET: কুরিয়ার স্ট্যাটাস রিফ্রেশ
import { json, err } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { safeJson } from '../../lib/settings';
import {
  courierCredsError, createPathaoOrder, createSteadfastOrder,
  loadCourierSettings, pathaoOrderStatus, steadfastOrderStatus,
  type CourierOrder,
} from '../../lib/courier';
import type { Env } from '../../lib/types';

interface OrderRow {
  id: number; order_no: string; name: string; phone: string; address: string;
  items: string; total: number; payment_method: string;
  courier: string; consignment_id: string;
}

async function loadOrder(env: Env, id: number): Promise<OrderRow | null> {
  return env.DB.prepare('SELECT id, order_no, name, phone, address, items, total, payment_method, courier, consignment_id FROM orders WHERE id = ?')
    .bind(id).first<OrderRow>();
}

function toCourierOrder(o: OrderRow): CourierOrder {
  const items = safeJson<Array<{ name?: string; qty?: number }>>(o.items, []);
  return {
    orderNo: o.order_no,
    name: o.name,
    phone: o.phone,
    address: o.address,
    total: o.total,
    paymentMethod: o.payment_method,
    itemsQty: items.reduce((a, i) => a + (Number(i.qty) || 0), 0),
    itemsText: items.map((i) => `${i.name || ''} x${i.qty || 1}`).join(', '),
  };
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  let body: { orderId?: number; courier?: string; weight?: number };
  try { body = (await request.json()) as typeof body; } catch { return err(400, 'bad_json', 'Bad request.'); }
  const id = Number(body.orderId);
  const courier = body.courier === 'steadfast' ? 'steadfast' : 'pathao';
  if (!id) return err(400, 'bad_order', 'Order not found.');
  const order = await loadOrder(env, id);
  if (!order) return err(404, 'not_found', 'Order not found.');
  if (order.consignment_id) return err(409, 'already_sent', `This order was already sent via ${order.courier === 'steadfast' ? 'Steadfast' : 'Pathao'} (Consignment: ${order.consignment_id}).`);
  const s = await loadCourierSettings(env);
  const credErr = courierCredsError(s, courier);
  if (credErr) return err(400, 'no_credentials', credErr);
  try {
    const co = toCourierOrder(order);
    const r = courier === 'pathao'
      ? await createPathaoOrder(s, co, Number(body.weight) || 0.5)
      : await createSteadfastOrder(s, co);
    await env.DB.prepare('UPDATE orders SET courier = ?, consignment_id = ?, courier_status = ? WHERE id = ?')
      .bind(courier, r.consignmentId, r.status, id).run();
    return json({ ok: true, courier, consignmentId: r.consignmentId, status: r.status });
  } catch (e) {
    return err(502, 'courier_failed', e instanceof Error ? e.message : 'Could not send to the courier.');
  }
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const id = Number(new URL(request.url).searchParams.get('orderId'));
  if (!id) return err(400, 'bad_order', 'Order not found.');
  const order = await loadOrder(env, id);
  if (!order) return err(404, 'not_found', 'Order not found.');
  if (!order.consignment_id) return err(400, 'not_sent', 'This order has not been sent to a courier yet.');
  const s = await loadCourierSettings(env);
  const credErr = courierCredsError(s, order.courier);
  if (credErr) return err(400, 'no_credentials', credErr);
  try {
    const status = order.courier === 'steadfast'
      ? await steadfastOrderStatus(s, order.consignment_id)
      : await pathaoOrderStatus(s, order.consignment_id);
    await env.DB.prepare('UPDATE orders SET courier_status = ? WHERE id = ?').bind(status, id).run();
    return json({ ok: true, status });
  } catch (e) {
    return err(502, 'courier_failed', e instanceof Error ? e.message : 'Could not get the status.');
  }
};
