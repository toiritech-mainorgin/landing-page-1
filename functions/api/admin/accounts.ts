// /api/admin/accounts — হিসাব ড্যাশবোর্ডের ডেটা + আয়/খরচ এন্ট্রি (অ্যাডমিন)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

interface OrderRow { total: number; discount: number; items: string; created_at: string }

function monthKey(d: Date): string {
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const url = new URL(request.url);
  const now = new Date();
  const month = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? String(url.searchParams.get('month')) : monthKey(now);

  const entries = await env.DB.prepare(
    "SELECT * FROM accounts_entries WHERE substr(entry_date, 1, 7) = ? ORDER BY entry_date DESC, id DESC"
  ).bind(month).all();
  const allEntries = await env.DB.prepare('SELECT kind, amount, category, entry_date FROM accounts_entries').all<{ kind: string; amount: number; category: string; entry_date: string }>();
  const orders = await env.DB.prepare(
    "SELECT total, discount, items, created_at FROM orders WHERE status != 'Cancelled'"
  ).all<OrderRow>();

  // মাসভিত্তিক সারি (শেষ ৬ মাস)
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) months.push(monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))));
  const series = months.map((m) => ({ month: m, orderIncome: 0, otherIncome: 0, expense: 0, net: 0 }));
  const byMonth = new Map(series.map((s) => [s.month, s]));
  for (const o of orders.results ?? []) {
    const s = byMonth.get(String(o.created_at).slice(0, 7));
    if (s) s.orderIncome += Number(o.total) || 0;
  }
  for (const e of allEntries.results ?? []) {
    const s = byMonth.get(String(e.entry_date).slice(0, 7));
    if (!s) continue;
    if (e.kind === 'income') s.otherIncome += Number(e.amount) || 0; else s.expense += Number(e.amount) || 0;
  }
  series.forEach((s) => { s.net = s.orderIncome + s.otherIncome - s.expense; });

  const cur = byMonth.get(month) || { month, orderIncome: 0, otherIncome: 0, expense: 0, net: 0 };
  let allOrderIncome = 0;
  const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of orders.results ?? []) {
    allOrderIncome += Number(o.total) || 0;
    try {
      const items = JSON.parse(o.items || '[]') as { name?: string; qty?: number; price?: number }[];
      for (const it of items) {
        const key = String(it.name || '');
        if (!key) continue;
        const p = prodMap.get(key) || { name: key, qty: 0, revenue: 0 };
        p.qty += Number(it.qty) || 0;
        p.revenue += (Number(it.price) || 0) * (Number(it.qty) || 0);
        prodMap.set(key, p);
      }
    } catch { /* পুরনো/ভাঙা items JSON বাদ */ }
  }
  let allOtherIncome = 0, allExpense = 0;
  const catMap = new Map<string, number>();
  for (const e of allEntries.results ?? []) {
    if (e.kind === 'income') allOtherIncome += Number(e.amount) || 0;
    else {
      allExpense += Number(e.amount) || 0;
      if (String(e.entry_date).slice(0, 7) === month) catMap.set(e.category || 'অন্যান্য', (catMap.get(e.category || 'অন্যান্য') || 0) + (Number(e.amount) || 0));
    }
  }
  const topProducts = [...prodMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  const expenseByCategory = [...catMap.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);

  return json({
    ok: true,
    month,
    entries: entries.results ?? [],
    current: cur,
    series,
    totals: { orderIncome: allOrderIncome, otherIncome: allOtherIncome, expense: allExpense, net: allOrderIncome + allOtherIncome - allExpense },
    topProducts,
    expenseByCategory,
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ op?: string; id?: number; kind?: string; title?: string; category?: string; amount?: number; entry_date?: string; note?: string }>(request);
  if (!body?.op) return err(400, 'bad_op', 'Missing op.');
  if (body.op === 'delete') {
    await env.DB.prepare('DELETE FROM accounts_entries WHERE id = ?').bind(Number(body.id) || 0).run();
    return json({ ok: true });
  }
  if (body.op === 'add') {
    const kind = body.kind === 'income' ? 'income' : 'expense';
    const title = String(body.title || '').trim().slice(0, 120);
    const amount = Math.max(0, Math.floor(Number(body.amount) || 0));
    if (!title) return err(400, 'bad_title', 'Write what this entry is for.');
    if (!amount) return err(400, 'bad_amount', 'Enter an amount.');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.entry_date || '')) ? String(body.entry_date) : new Date().toISOString().slice(0, 10);
    await env.DB.prepare('INSERT INTO accounts_entries (kind, title, category, amount, entry_date, note) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(kind, title, String(body.category || '').trim().slice(0, 60), amount, date, String(body.note || '').trim().slice(0, 300)).run();
    return json({ ok: true });
  }
  return err(400, 'bad_op', 'Unknown op.');
};
