// POST /api/orders/track — অর্ডার নম্বর + ফোন নম্বর দুটোই মিললে তবেই অর্ডারের অবস্থা দেখা যায়
// (আগে শুধু ফোন নম্বর দিলেই অন্যের অর্ডার দেখা যেত — সেই প্রাইভেসি ঝুঁকি বন্ধ করা হলো)
// কুরিয়ারে পাঠানো অর্ডারে কুরিয়ারের লাইভ স্ট্যাটাসও ফেরত যায় — পেজ খোলার মুহূর্তে কুরিয়ার API
// থেকে টাটকা অবস্থা এনে D1-তেও হালনাগাদ করা হয়, যাতে ক্রেতা সত্যিকারের লাইভ ট্র্যাকিং দেখেন।
import { json, err, readJson, normalizePhone, isValidBdPhone } from '../../lib/http';
import { safeJson } from '../../lib/settings';
import { loadCourierSettings, pathaoOrderStatus, steadfastOrderStatus } from '../../lib/courier';
import type { Env } from '../../lib/types';

function normalizeOrderNo(raw: unknown): string {
  let s = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^\d+$/.test(s)) s = 'ORD' + s;
  if (s.startsWith('ORD') && s.length > 3) s = 'ORD-' + s.slice(3);
  return s;
}

interface TrackRow {
  id: number; order_no: string; items: string; total: number; status: string; created_at: string;
  courier: string; consignment_id: string; courier_status: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ phone?: unknown; orderNo?: unknown }>(request);
  const phone = normalizePhone(body?.phone);
  const orderNo = normalizeOrderNo(body?.orderNo);
  if (!isValidBdPhone(phone)) return err(400, 'invalid_phone', 'Please enter a valid mobile number (01XXXXXXXXX).');
  if (!orderNo) return err(400, 'order_no_required', 'Please enter your order number (e.g. ORD-123456).');
  const res = await env.DB.prepare(
    'SELECT id, order_no, items, total, status, created_at, courier, consignment_id, courier_status FROM orders WHERE phone = ? AND UPPER(order_no) = ? LIMIT 1'
  )
    .bind(phone, orderNo)
    .all<TrackRow>();
  const orders = [];
  for (const o of res.results ?? []) {
    let courierStatus = o.courier_status || '';
    if (o.consignment_id) {
      // লাইভ রিফ্রেশ: কুরিয়ারের কাছ থেকে এই মুহূর্তের অবস্থা — ব্যর্থ হলে সংরক্ষিত অবস্থাই থাকবে
      try {
        const s = await loadCourierSettings(env);
        const live = o.courier === 'steadfast'
          ? await steadfastOrderStatus(s, o.consignment_id)
          : await pathaoOrderStatus(s, o.consignment_id);
        if (live) {
          courierStatus = live;
          if (live !== (o.courier_status || '')) {
            await env.DB.prepare('UPDATE orders SET courier_status = ? WHERE id = ?').bind(live, o.id).run();
          }
        }
      } catch { /* লাইভ স্ট্যাটাস না পেলে সংরক্ষিতটাই দেখানো হবে */ }
    }
    orders.push({
      orderNo: o.order_no,
      items: safeJson<{ name: string; qty: number }[]>(o.items, []).map((i) => ({ name: i.name, qty: i.qty })),
      total: o.total,
      status: o.status,
      createdAt: o.created_at,
      courier: o.courier || '',
      consignmentId: o.consignment_id || '',
      courierStatus,
    });
  }
  return json({ ok: true, orders });
};
