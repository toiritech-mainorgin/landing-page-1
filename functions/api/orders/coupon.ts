// POST /api/orders/coupon — checkout coupon check (multi-coupon table + legacy fallback)
import { json, err, readJson } from '../../lib/http';
import { findCoupon, couponDiscount } from '../../lib/coupon';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ code?: unknown; subtotal?: unknown }>(request);
  const code = String(body?.code ?? '').trim().toUpperCase();
  const subtotal = Math.max(0, Math.floor(Number(body?.subtotal) || 0));
  if (!code) return err(400, 'invalid_coupon', 'Enter a coupon code.');
  const c = await findCoupon(env, code);
  if (!c) return err(400, 'invalid_coupon', 'This coupon code is not valid.');
  return json({ ok: true, type: c.type, value: c.value, percent: c.type === 'percent' ? c.value : 0, discount: couponDiscount(c, subtotal) });
};
