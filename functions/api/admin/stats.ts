// GET /api/admin/stats — ড্যাশবোর্ডের হিসাব (তারিখ-ফিল্টারসহ: ?from=YYYY-MM-DD&to=YYYY-MM-DD)
// সময়সীমা Asia/Dhaka (UTC+6) অনুযায়ী ধরা হয় — created_at UTC-তে থাকে, তাই '+6 hours' যোগ করা হয়।
import { json } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { ORDER_STATUSES } from '../orders';
import type { Env } from '../../lib/types';

interface OrderItemRow {
  id?: string;
  name?: string;
  price?: number;
  qty?: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const db = env.DB;

  const url = new URL(request.url);
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  const scoped = DATE_RE.test(from) && DATE_RE.test(to);
  // period clause — Dhaka তারিখ অনুযায়ী
  const period = scoped ? " AND date(created_at, '+6 hours') BETWEEN ? AND ?" : '';
  const binds: string[] = scoped ? [from, to] : [];
  const periodFromStart = scoped ? " WHERE date(created_at, '+6 hours') BETWEEN ? AND ?" : '';

  const [total, pending, deliveredRev, todayCount, prodCount, custCount, revenue, todayRevRow, statusRows, itemRows, lowStockRows] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS n FROM orders${periodFromStart}`).bind(...binds).first<{ n: number }>(),
    db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'New'${period}`).bind(...binds).first<{ n: number }>(),
    db.prepare(`SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status = 'Delivered'${period}`).bind(...binds).first<{ s: number }>(),
    db.prepare("SELECT COUNT(*) AS n FROM orders WHERE date(created_at, '+6 hours') = date('now', '+6 hours')").first<{ n: number }>(),
    db.prepare('SELECT COUNT(*) AS n FROM products').first<{ n: number }>(),
    db.prepare('SELECT COUNT(DISTINCT phone) AS n FROM orders').first<{ n: number }>(),
    db.prepare(`SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status != 'Cancelled'${period}`).bind(...binds).first<{ s: number }>(),
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS s FROM orders WHERE date(created_at, '+6 hours') = date('now', '+6 hours')").first<{ n: number; s: number }>(),
    db.prepare(`SELECT status, COUNT(*) AS n FROM orders${periodFromStart} GROUP BY status`).bind(...binds).all<{ status: string; n: number }>(),
    db.prepare(`SELECT items FROM orders WHERE status != 'Cancelled'${period}`).bind(...binds).all<{ items: string }>(),
    db.prepare('SELECT id, name, stock FROM products WHERE active = 1 AND stock <= 5 ORDER BY stock ASC, name ASC LIMIT 8').all<{ id: string; name: string; stock: number }>(),
  ]);

  // অবস্থা অনুযায়ী সংখ্যা (সব জানা অবস্থা সবসময় থাকবে)
  const byStatus: Record<string, number> = {};
  for (const s of ORDER_STATUSES) byStatus[s] = 0;
  for (const r of statusRows.results ?? []) byStatus[r.status] = r.n;

  // সেরা বিক্রিত পণ্য — সিলেক্ট করা সময়সীমার অর্ডারের items JSON যোগ করে
  const agg = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const row of itemRows.results ?? []) {
    let items: OrderItemRow[] = [];
    try {
      items = JSON.parse(row.items) as OrderItemRow[];
    } catch {
      items = [];
    }
    for (const it of items) {
      const key = String(it.id || it.name || '');
      if (!key) continue;
      const cur = agg.get(key) ?? { name: String(it.name || key), qty: 0, revenue: 0 };
      const qty = Math.max(0, Math.floor(Number(it.qty) || 0));
      cur.qty += qty;
      cur.revenue += (Number(it.price) || 0) * qty;
      agg.set(key, cur);
    }
  }
  const topProducts = [...agg.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 5);

  return json({
    ok: true,
    period: scoped ? { from, to } : null,
    // আগের ফিল্ড (পেছনের সামঞ্জস্যের জন্য — এখন সময়সীমা অনুযায়ী)
    totalOrders: total?.n ?? 0,
    pendingOrders: pending?.n ?? 0,
    deliveredRevenue: deliveredRev?.s ?? 0,
    todayOrders: todayCount?.n ?? 0,
    totalProducts: prodCount?.n ?? 0,
    // ড্যাশবোর্ডের হিসাব
    totals: {
      orders: total?.n ?? 0,
      revenue: revenue?.s ?? 0,
      returned: byStatus['Returned'] ?? 0,
      products: prodCount?.n ?? 0,
      customers: custCount?.n ?? 0,
    },
    today: { orders: todayRevRow?.n ?? 0, revenue: todayRevRow?.s ?? 0 },
    byStatus,
    topProducts,
    lowStock: lowStockRows.results ?? [],
  });
};
