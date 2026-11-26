// GET /api/admin/export?type=products|customers|orders|packages&from=YYYY-MM-DD&to=YYYY-MM-DD
// পুরো ডাটার CSV ব্যাকআপ ডাউনলোড (শুধু অ্যাডমিন)। তারিখের সীমা Dhaka দিন অনুযায়ী
// (ড্যাশবোর্ডের মতোই date(created_at, '+6 hours'))। from/to খালি মানে সব ডাটা —
// কোনো ডাটা কখনো অটো-ডিলিট হয় না।
import { err } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { toCsv } from '../../lib/csv';
import { DATA_TYPES, tableColumns } from '../../lib/dataio';
import type { Env } from '../../lib/types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const url = new URL(request.url);
  const type = url.searchParams.get('type') || '';
  const cfg = DATA_TYPES[type];
  if (!cfg) return err(400, 'bad_type', 'Unknown export type.');
  const cols = (await tableColumns(env, cfg.table)).map((c) => c.name).filter((n) => !cfg.exclude.includes(n));
  if (!cols.length) return err(400, 'not_available', `The "${type}" data is not available on this website.`);

  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) return err(400, 'bad_date', 'Dates must be YYYY-MM-DD.');

  let sql = `SELECT ${cols.map((c) => `"${c}"`).join(', ')} FROM ${cfg.table}`;
  const conds: string[] = [];
  const binds: string[] = [];
  if (from) { conds.push("date(created_at, '+6 hours') >= ?"); binds.push(from); }
  if (to) { conds.push("date(created_at, '+6 hours') <= ?"); binds.push(to); }
  if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
  sql += ` ORDER BY ${cfg.orderBy} ASC LIMIT 10000`;

  const res = await env.DB.prepare(sql).bind(...binds).all<Record<string, unknown>>();
  const csv = '\uFEFF' + toCsv(cols, res.results ?? []);
  const today = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${type}-export-${today}.csv"`,
      'cache-control': 'no-store',
    },
  });
};
