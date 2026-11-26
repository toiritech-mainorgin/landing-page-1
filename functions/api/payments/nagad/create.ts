// /api/payments/nagad/create — starts a Nagad gateway payment for an order
import { json, err, readJson } from '../../../lib/http';
import { nagadConfig, nagadInitialize, nagadComplete } from '../../../lib/nagad';
import type { Env } from '../../../lib/types';

interface OrderRow { id: number; order_no: string; phone: string; total: number; payment_status: string; }

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ orderNo?: unknown }>(request);
  const orderNo = String(body?.orderNo || '').trim();
  if (!orderNo) return err(400, 'bad_request', 'Order number is required.');
  const cfg = await nagadConfig(env);
  if (!cfg) return err(400, 'gateway_off', 'Online Nagad payment is not available right now.');
  const order = await env.DB.prepare('SELECT id, order_no, phone, total, payment_status FROM orders WHERE order_no = ?')
    .bind(orderNo).first<OrderRow>();
  if (!order) return err(404, 'not_found', 'Order not found.');
  if (order.payment_status === 'Paid') return err(400, 'already_paid', 'This order is already paid.');
  try {
    const origin = new URL(request.url).origin;
    const ip = request.headers.get('CF-Connecting-IP') || '';
    const init = await nagadInitialize(cfg, order.order_no, ip);
    const redirectURL = await nagadComplete(cfg, init, order.order_no, order.total, origin + '/api/payments/nagad/callback', ip);
    await env.DB.prepare("UPDATE orders SET payment_id = ?, payment_status = 'Pending' WHERE id = ?")
      .bind(init.paymentReferenceId, order.id).run();
    return json({ ok: true, nagadURL: redirectURL });
  } catch (e) {
    return err(502, 'nagad_error', e instanceof Error ? e.message : 'Nagad could not start the payment.');
  }
};
