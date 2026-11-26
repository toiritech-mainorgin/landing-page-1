// /api/admin/settings — GET/POST সব সেটিংস (থিমসহ) (অ্যাডমিন)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { getSettings, setSettings } from '../../lib/settings';
import type { Env } from '../../lib/types';

// অ্যাডমিন থেকে বদলানো যায় এমন কী (লাইসেন্স কী এখান থেকে বদলানো যায় না)
const EDITABLE = [
  'shop_name', 'shop_tagline', 'whatsapp', 'support_whatsapp', 'messenger', 'phone_display', 'email', 'address',
  'bkash_no', 'nagad_no', 'delivery_inside', 'delivery_outside',
  'about_text', 'hours', 'trust_items', 'identify_points',
  'sec_title_products', 'sec_title_packages', 'sec_title_identify', 'sec_title_reviews', 'sec_title_faq',
  'bkash_pay_mode', 'bkash_env', 'bkash_username', 'bkash_password', 'bkash_app_key', 'bkash_app_secret',
  'pay_cod', 'pay_bkash', 'pay_nagad', 'nagad_pay_mode', 'nagad_env', 'nagad_merchant_id', 'nagad_merchant_number', 'nagad_private_key', 'nagad_public_key',
  'announcement', 'hero_title', 'hero_headline', 'hero_cta_text', 'hero_cta_link', 'hero_sub', 'hero_image', 'hero_image_2', 'hero_tag', 'stats_list', 'offer_title', 'offer_sub', 'offer_image',
  'coupon_code', 'coupon_percent', 'popup_enabled', 'popup_image', 'popup_title', 'popup_sub', 'popup_link',
  'sec_title_categories', 'sec_title_topselling', 'sec_title_justforyou',
  'why_title', 'facebook_url', 'instagram_url', 'youtube_url', 'footer_quick_title', 'footer_imp_title',
  'show_categories', 'show_offer', 'show_reviews', 'show_faq', 'theme', 'sections',
  'pathao_client_id', 'pathao_client_secret', 'pathao_username', 'pathao_password', 'pathao_store_id',
  'steadfast_api_key', 'steadfast_secret_key', 'default_courier', 'invoice_note',
  'trk_meta_pixel_on', 'trk_meta_pixel_id', 'trk_meta_capi_on', 'trk_meta_token', 'trk_meta_test_code',
  'trk_gtm_on', 'trk_gtm_id', 'trk_ga4_on', 'trk_ga4_id', 'trk_tiktok_on', 'trk_tiktok_id',
  'trk_custom_head', 'trk_custom_body_end',
  'seo_home_title', 'seo_description', 'seo_og_image', 'seo_gsc_code', 'seo_robots',
];

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const all = await getSettings(env);
  return json({ ok: true, settings: all });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const entries: Record<string, string> = {};
  for (const k of EDITABLE) {
    if (body[k] !== undefined) entries[k] = String(body[k]).slice(0, k === 'theme' ? 1000 : (k === 'trk_custom_head' || k === 'trk_custom_body_end' || k === 'seo_robots' ? 8000 : 2000));
  }
  // সংখ্যার ফিল্ড যাচাই
  for (const nk of ['delivery_inside', 'delivery_outside']) {
    if (entries[nk] !== undefined) {
      const n = Math.max(0, Math.floor(Number(entries[nk]) || 0));
      entries[nk] = String(n);
    }
  }
  for (const bk of ['show_categories', 'show_offer', 'show_reviews', 'show_faq', 'popup_enabled', 'trk_meta_pixel_on', 'trk_meta_capi_on', 'trk_gtm_on', 'trk_ga4_on', 'trk_tiktok_on']) {
    if (entries[bk] !== undefined) entries[bk] = entries[bk] === '0' || entries[bk] === 'false' ? '0' : '1';
  }
  if (entries.coupon_percent !== undefined) {
    entries.coupon_percent = String(Math.max(0, Math.min(90, Math.floor(Number(entries.coupon_percent) || 0))));
  }
  if (entries.coupon_code !== undefined) {
    entries.coupon_code = entries.coupon_code.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30);
  }
  if (entries.theme !== undefined) {
    try {
      const t = JSON.parse(entries.theme) as Record<string, unknown>;
      for (const ck of ['brand', 'dark', 'accent', 'soft']) {
        if (!/^#[0-9a-fA-F]{6}$/.test(String(t[ck] ?? ''))) return err(400, 'invalid_theme', 'Invalid theme colour.');
      }
      // নতুন সারফেস ফিল্ড — থাকলে যাচাই, না থাকলে ফ্রন্টএন্ড ডিফল্ট (পুরনো থিম ভাঙবে না)
      for (const ck of ['bg', 'surface', 'surface2', 'text', 'muted', 'border']) {
        if (t[ck] !== undefined && !/^#[0-9a-fA-F]{6}$/.test(String(t[ck]))) return err(400, 'invalid_theme', 'Invalid theme colour.');
      }
    } catch {
      return err(400, 'invalid_theme', 'Invalid theme data.');
    }
  }
  if (entries.sections !== undefined) {
    // হোমপেজ সেকশন on/off — JSON অবজেক্ট, মান boolean-এ রূপান্তর করে সংরক্ষণ
    try {
      const s = JSON.parse(entries.sections) as unknown;
      if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('not-object');
      const clean: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(s as Record<string, unknown>)) {
        clean[k.slice(0, 40)] = !(v === false || v === '0' || v === 0);
      }
      entries.sections = JSON.stringify(clean);
    } catch {
      return err(400, 'invalid_sections', 'Invalid sections data.');
    }
  }
  await setSettings(env, entries);
  return json({ ok: true });
};
