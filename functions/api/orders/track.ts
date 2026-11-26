// POST /api/orders/track — অর্ডার নম্বর + ফোন নম্বর দুটোই মিললে তবেই অর্ডারের অবস্থা দেখা যায়
// (আগে শুধু ফোন নম্বর দিলেই অন্যের অর্ডার দেখা যেত — সেই প্রাইভেসি ঝুঁকি বন্ধ করা হলো)
import { json, err, readJson, normalizePhone, isValidBdPhone } from '../../lib/http';
import { safeJson } from '../../lib/settings';
import type { Env } from '../../lib/types';

function normalizeOrderNo(raw: unknown): string {
  let s = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^\d+$/.test(s)) s = 'ORD' + s;
  if (s.startsWith('ORD') && s.length > 3) s = 'ORD-' + s.slice(3);
  return s;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ phone?: unknown; orderNo?: unknown }>(request);
  const phone = normalizePhone(body?.phone);
  const orderNo = normalizeOrderNo(body?.orderNo);
  if (!isValidBdPhone(phone)) return err(400, 'invalid_phone', 'Please enter a valid mobile number (01XXXXXXXXX).');
  if (!orderNo) return err(400, 'order_no_required', 'Please enter your order number (e.g. ORD-123456).');
  const res = await env.DB.prepare(
    'SELECT order_no, items, total, status, created_at FROM orders WHERE phone = ? AND UPPER(order_no) = ? LIMIT 1'
  )
    .bind(phone, orderNo)
    .all<{ order_no: string; items: string; total: number; status: string; created_at: string }>();
  return json({
    ok: true,
    orders: (res.results ?? []).map((o) => ({
      orderNo: o.order_no,
      items: safeJson<{ name: string; qty: number }[]>(o.items, []).map((i) => ({ name: i.name, qty: i.qty })),
      total: o.total,
      status: o.status,
      createdAt: o.created_at,
    })),
  });
};
