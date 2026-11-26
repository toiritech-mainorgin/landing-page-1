// /api/payments/nagad/callback — Nagad sends the customer back here; we verify server-side before marking Paid
import { nagadConfig, nagadVerify } from '../../../lib/nagad';
import type { Env } from '../../../lib/types';

interface OrderRow { id: number; order_no: string; total: number; payment_status: string; }

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const refId = url.searchParams.get('payment_ref_id') || '';
  const statusParam = (url.searchParams.get('status') || '').toLowerCase();
  const back = (orderNo: string, s: string) =>
    Response.redirect(url.origin + '/payment-result?o=' + encodeURIComponent(orderNo) + '&s=' + s, 302);

  if (!refId) return back('', 'failed');
  const order = await env.DB.prepare('SELECT id, order_no, total, payment_status FROM orders WHERE payment_id = ?')
    .bind(refId).first<OrderRow>();
  if (!order) return back('', 'failed');
  if (order.payment_status === 'Paid') return back(order.order_no, 'success');

  const cfg = await nagadConfig(env);
  if (!cfg) return back(order.order_no, 'failed');
  try {
    const ip = request.headers.get('CF-Connecting-IP') || '';
    const v = await nagadVerify(cfg, refId, ip);
    const amountOk = Math.round(v.amount) === Math.round(order.total);
    if (v.status === 'Success' && amountOk) {
      await env.DB.prepare("UPDATE orders SET payment_status = 'Paid', trx_id = ? WHERE id = ?")
        .bind(v.issuerRef || refId, order.id).run();
      return back(order.order_no, 'success');
    }
    return back(order.order_no, statusParam.includes('cancel') ? 'cancelled' : 'failed');
  } catch {
    return back(order.order_no, 'failed');
  }
};
