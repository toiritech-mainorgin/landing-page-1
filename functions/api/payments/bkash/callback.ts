// /api/payments/bkash/callback — বিকাশ থেকে ফেরত এসে সার্ভার-সাইডে যাচাই করে অর্ডার Paid করা
import { bkashConfig, bkashExecutePayment, bkashQueryPayment } from '../../../lib/bkash';
import type { Env } from '../../../lib/types';

interface OrderRow { id: number; order_no: string; total: number; payment_status: string; }

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const paymentID = url.searchParams.get('paymentID') || '';
  const status = (url.searchParams.get('status') || '').toLowerCase();
  const back = (orderNo: string, s: string) =>
    Response.redirect(url.origin + '/payment-result?o=' + encodeURIComponent(orderNo) + '&s=' + s, 302);

  if (!paymentID) return back('', 'failed');
  const order = await env.DB.prepare('SELECT id, order_no, total, payment_status FROM orders WHERE payment_id = ?')
    .bind(paymentID).first<OrderRow>();
  if (!order) return back('', 'failed');
  if (order.payment_status === 'Paid') return back(order.order_no, 'success');
  if (status !== 'success') return back(order.order_no, status === 'cancel' || status === 'cancelled' ? 'cancelled' : 'failed');

  const cfg = await bkashConfig(env);
  if (!cfg) return back(order.order_no, 'failed');
  try {
    let d = await bkashExecutePayment(env, cfg, paymentID);
    if (d.transactionStatus !== 'Completed') {
      // execute-এ ঝামেলা হলে query দিয়ে চূড়ান্ত অবস্থা দেখা
      d = await bkashQueryPayment(env, cfg, paymentID);
    }
    const amountOk = Math.round(Number(d.amount || 0)) === Math.round(order.total);
    if (d.transactionStatus === 'Completed' && d.trxID && amountOk) {
      await env.DB.prepare("UPDATE orders SET payment_status = 'Paid', trx_id = ? WHERE id = ?")
        .bind(d.trxID, order.id).run();
      return back(order.order_no, 'success');
    }
    return back(order.order_no, 'failed');
  } catch {
    return back(order.order_no, 'failed');
  }
};
