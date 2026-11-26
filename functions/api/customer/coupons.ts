// GET /api/customer/coupons — currently usable coupons for the account page
import { json } from '../../lib/http';
import { requireCustomer } from '../../lib/customer';
import { getSettings } from '../../lib/settings';
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const today = new Date().toISOString().slice(0, 10);
  let coupons: { code: string; percent: number; type: string; value: number; expiresOn: string }[] = [];
  try {
    const res = await env.DB.prepare(
      "SELECT code, type, value, expires_on FROM coupons WHERE active = 1 AND (expires_on = '' OR expires_on >= ?) ORDER BY id DESC",
    ).bind(today).all<{ code: string; type: string; value: number; expires_on: string }>();
    coupons = (res.results ?? []).map((c) => ({ code: c.code, type: c.type, value: c.value, percent: c.type === 'percent' ? c.value : 0, expiresOn: c.expires_on }));
  } catch { /* table not migrated yet */ }
  if (!coupons.length) {
    const s = await getSettings(env, ['coupon_code', 'coupon_percent']);
    const code = String(s.coupon_code || '').trim().toUpperCase();
    const percent = Math.max(0, Math.min(90, Number(s.coupon_percent || 0)));
    if (code && percent > 0) coupons = [{ code, percent, type: 'percent', value: percent, expiresOn: '' }];
  }
  return json({ ok: true, coupons });
};
