// /api/admin/coupons — coupon list / create / delete / toggle (admin)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

interface CouponRow { id: number; code: string; type: string; value: number; expires_on: string; active: number; created_at: string }

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const res = await env.DB.prepare('SELECT * FROM coupons ORDER BY id DESC').all<CouponRow>();
  return json({ ok: true, coupons: (res.results ?? []).map((c) => ({ id: c.id, code: c.code, type: c.type, value: c.value, expiresOn: c.expires_on, active: !!c.active, createdAt: c.created_at })) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = (await readJson<Record<string, unknown>>(request)) || {};
  const op = String(body.op || '');
  if (op === 'create') {
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const type = body.type === 'fixed' ? 'fixed' : 'percent';
    const value = Math.floor(Number(body.value) || 0);
    const expiresOn = String(body.expiresOn || '').trim();
    if (code.length < 3) return err(400, 'bad_code', 'Coupon code needs at least 3 characters (letters, numbers, - or _).');
    if (value <= 0) return err(400, 'bad_value', 'Discount value must be more than 0.');
    if (type === 'percent' && value > 90) return err(400, 'bad_value', 'Percent discount can be at most 90%.');
    if (expiresOn && !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return err(400, 'bad_date', 'Expiry date format is wrong.');
    const dupe = await env.DB.prepare('SELECT id FROM coupons WHERE code = ?').bind(code).first();
    if (dupe) return err(400, 'dupe', 'A coupon with this code already exists.');
    await env.DB.prepare('INSERT INTO coupons (code, type, value, expires_on) VALUES (?, ?, ?, ?)').bind(code, type, value, expiresOn).run();
    return json({ ok: true });
  }
  if (op === 'delete') {
    await env.DB.prepare('DELETE FROM coupons WHERE id = ?').bind(Number(body.id) || 0).run();
    return json({ ok: true });
  }
  if (op === 'toggle') {
    await env.DB.prepare('UPDATE coupons SET active = ? WHERE id = ?').bind(body.active ? 1 : 0, Number(body.id) || 0).run();
    return json({ ok: true });
  }
  return err(400, 'bad_op', 'Unknown operation.');
};
