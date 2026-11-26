/* Coupon lookup — coupons table first (multi-coupon), legacy single settings coupon as fallback. */
import { getSettings } from './settings';
import type { Env } from './types';

export interface Coupon { code: string; type: 'percent' | 'fixed'; value: number }

export async function findCoupon(env: Env, rawCode: string): Promise<Coupon | null> {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT code, type, value, expires_on FROM coupons WHERE code = ? AND active = 1",
    ).bind(code).first<{ code: string; type: string; value: number; expires_on: string }>();
    if (row) {
      if (row.expires_on && row.expires_on < new Date().toISOString().slice(0, 10)) return null;
      const value = Math.max(0, Number(row.value || 0));
      if (!value) return null;
      return { code: row.code, type: row.type === 'fixed' ? 'fixed' : 'percent', value: row.type === 'fixed' ? value : Math.min(90, value) };
    }
  } catch { /* coupons table not migrated yet — fall through to legacy */ }
  const s = await getSettings(env, ['coupon_code', 'coupon_percent']);
  const validCode = String(s.coupon_code || '').trim().toUpperCase();
  const pct = Math.max(0, Math.min(90, Number(s.coupon_percent || 0)));
  if (validCode && pct && code === validCode) return { code: validCode, type: 'percent', value: pct };
  return null;
}

export function couponDiscount(c: Coupon, subtotal: number): number {
  if (c.type === 'fixed') return Math.min(c.value, subtotal);
  return Math.round((subtotal * c.value) / 100);
}
