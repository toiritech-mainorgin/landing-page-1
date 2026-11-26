// POST /api/admin/import { type, csv } — CSV ব্যাকআপ থেকে ডাটা রিস্টোর (শুধু অ্যাডমিন)।
// ডুপ্লিকেট দুবার ঢোকে না: প্রোডাক্ট/প্যাকেজ id, কাস্টমার phone, অর্ডার order_no দিয়ে চেনা হয়।
// ইম্পোর্ট করা অর্ডারে imported = 1 বসে — ওগুলোর স্টক-প্রভাব পুরনো সাইটেই হয়ে গেছে,
// তাই পরে স্ট্যাটাস বদলালেও এই সাইটে স্টক নড়ে না (admin/orders/[id] ফ্ল্যাগটা দেখে)।
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { parseCsv } from '../../lib/csv';
import { DATA_TYPES, tableColumns } from '../../lib/dataio';
import { ORDER_STATUSES } from '../orders';
import type { Env } from '../../lib/types';

const MAX_CSV_CHARS = 8_000_000;
const MAX_ROWS = 5000;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<{ type?: unknown; csv?: unknown }>(request);
  const type = String(body?.type ?? '');
  const cfg = DATA_TYPES[type];
  if (!cfg) return err(400, 'bad_type', 'Unknown import type.');
  const csvText = String(body?.csv ?? '');
  if (!csvText.trim()) return err(400, 'empty', 'The CSV file is empty.');
  if (csvText.length > MAX_CSV_CHARS) return err(400, 'too_large', 'The CSV file is too large.');

  const rows = parseCsv(csvText);
  if (!rows.length) return err(400, 'no_rows', 'No data rows found in the CSV — check the file has a header row and data.');
  if (rows.length > MAX_ROWS) return err(400, 'too_many', `Too many rows (max ${MAX_ROWS}).`);

  const colInfos = await tableColumns(env, cfg.table);
  if (!colInfos.length) return err(400, 'not_available', `The "${type}" data is not available on this website.`);
  const colMap = new Map(colInfos.map((c) => [c.name, c]));

  // আগে থেকে থাকা কীগুলো একবারে তুলে নিই — ডুপ্লিকেট চেকের জন্য
  const existing = new Set<string>();
  const keyRes = await env.DB.prepare(`SELECT "${cfg.key}" AS k FROM ${cfg.table}`).all<{ k: unknown }>();
  for (const r of keyRes.results ?? []) existing.add(String(r.k ?? ''));

  let added = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];
  const fail = (rowNo: number, why: string) => {
    failed++;
    if (errors.length < 10) errors.push(`Row ${rowNo}: ${why}`);
  };

  for (let idx = 0; idx < rows.length; idx++) {
    const rowNo = idx + 2; // CSV-তে হেডার ১ নম্বর সারি
    const row = rows[idx];
    const keyVal = String(row[cfg.key] ?? '').trim();
    if (!keyVal) { fail(rowNo, `missing ${cfg.key}`); continue; }
    if (existing.has(keyVal)) { skipped++; continue; }

    // টেবিলে আছে এমন কলামই শুধু নিই; ছবি/মিডিয়া ও সার্ভার-নিয়ন্ত্রিত কলাম বাদ
    const values: Record<string, unknown> = {};
    for (const [col, raw] of Object.entries(row)) {
      if (!colMap.has(col) || cfg.exclude.includes(col) || cfg.skipOnImport.includes(col)) continue;
      const info = colMap.get(col)!;
      const v = String(raw ?? '');
      const isNum = /INT|REAL|FLOA|DOUB|NUM/.test(info.type.toUpperCase());
      if (isNum) {
        if (v.trim() === '') continue; // খালি মানে কলামের ডিফল্ট
        const n = Number(v);
        if (!Number.isFinite(n)) { values[col] = 0; continue; }
        values[col] = info.type.toUpperCase().includes('REAL') || info.type.toUpperCase().includes('FLOA') || info.type.toUpperCase().includes('DOUB') ? n : Math.floor(n);
      } else {
        values[col] = v;
      }
    }
    values[cfg.key] = keyVal;

    if (type === 'products' || type === 'packages') {
      if (!String(values.name ?? '').trim()) { fail(rowNo, 'missing name'); continue; }
    }
    if (type === 'customers') {
      if (!String(values.name ?? '').trim()) { fail(rowNo, 'missing name'); continue; }
      if (!String(values.password_hash ?? '').trim()) { fail(rowNo, 'missing password_hash'); continue; }
      // id ধরে রাখা যায় শুধু ওই id ফাঁকা থাকলে; না হলে নতুন id নেবে
      if (values.id !== undefined && values.id !== '') {
        const taken = await env.DB.prepare('SELECT id FROM customers WHERE id = ?').bind(values.id).first();
        if (taken) delete values.id;
      }
    }
    if (type === 'orders') {
      const st = String(values.status ?? '');
      if (st && !ORDER_STATUSES.includes(st)) { fail(rowNo, `unknown status "${st}"`); continue; }
      values.imported = 1;
      values.stock_applied = 0;
    }

    const cols = Object.keys(values);
    try {
      await env.DB.prepare(`INSERT INTO ${cfg.table} (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .bind(...cols.map((c) => values[c]))
        .run();
      existing.add(keyVal);
      added++;
    } catch (e) {
      fail(rowNo, e instanceof Error ? e.message.slice(0, 120) : 'insert failed');
    }
  }

  return json({ ok: true, type, added, skipped, failed, errors });
};
