// /api/payments/bkash/create — অর্ডারের জন্য বিকাশ গেটওয়ে পেমেন্ট শুরু
import { json, err, readJson } from '../../../lib/http';
import { bkashConfig, bkashCreatePayment } from '../../../lib/bkash';
import type { Env } from '../../../lib/types';

interface OrderRow { id: number; order_no: string; phone: string; total: number; payment_status: string; }

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ orderNo?: unknown }>(request);
  const orderNo = String(body?.orderNo || '').trim();
  if (!orderNo) return err(400, 'bad_request', 'Order number is required.');
  const cfg = await bkashConfig(env);
  if (!cfg) return err(400, 'gateway_off', 'Online bKash payment is not available right now.');
  const order = await env.DB.prepare('SELECT id, order_no, phone, total, payment_status FROM orders WHERE order_no = ?')
    .bind(orderNo).first<OrderRow>();
  if (!order) return err(404, 'not_found', 'Order not found.');
  if (order.payment_status === 'Paid') return err(400, 'already_paid', 'This order is already paid.');
  try {
    const origin = new URL(request.url).origin;
    const p = await bkashCreatePayment(env, cfg, {
      amount: order.total,
      invoice: order.order_no,
      payerReference: order.phone,
      callbackURL: origin + '/api/payments/bkash/callback',
    });
    await env.DB.prepare("UPDATE orders SET payment_id = ?, payment_status = 'Pending' WHERE id = ?")
      .bind(p.paymentID, order.id).run();
    return json({ ok: true, bkashURL: p.bkashURL });
  } catch (e) {
    return err(502, 'bkash_error', e instanceof Error ? e.message : 'bKash could not start the payment.');
  }
};
