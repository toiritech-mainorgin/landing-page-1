// সেটিংস KV — পড়া/লেখা
import type { Env } from './types';

export async function getSettings(env: Env, keys?: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let rows: { key: string; value: string }[] = [];
  if (keys && keys.length) {
    const res = await env.DB.prepare(`SELECT key, value FROM settings WHERE key IN (${keys.map(() => '?').join(',')})`)
      .bind(...keys)
      .all<{ key: string; value: string }>();
    rows = res.results ?? [];
  } else {
    const res = await env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
    rows = res.results ?? [];
  }
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export async function setSettings(env: Env, entries: Record<string, string>): Promise<void> {
  const stmts = Object.entries(entries).map(([k, v]) =>
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v)
  );
  if (stmts.length) await env.DB.batch(stmts);
}

/** হোমপেজের সেকশনসমূহ — settings-এর 'sections' JSON থেকে on/off */
export const SECTION_KEYS = ['hero', 'trust', 'products', 'identify', 'packages', 'reviews', 'faq'];

export function parseSections(raw: string | undefined): Record<string, boolean> {
  const parsed = safeJson<Record<string, unknown>>(raw, {});
  const out: Record<string, boolean> = {};
  for (const k of SECTION_KEYS) out[k] = !(parsed[k] === false || parsed[k] === '0' || parsed[k] === 0);
  return out;
}

/** ক্রেতার ব্রাউজারে পাঠানো নিরাপদ — লাইসেন্স স্বাক্ষর/গোপন তথ্য বাদ */
export function publicSettings(all: Record<string, string>): Record<string, unknown> {
  const theme = safeJson(all.theme, {});
  const sections = parseSections(all.sections);
  return {
    shopName: all.shop_name || 'My Shop',
    tagline: all.shop_tagline || '',
    whatsapp: all.whatsapp || '',
    supportWhatsapp: all.support_whatsapp || '',
    messenger: all.messenger || '',
    phoneDisplay: all.phone_display || '',
    email: all.email || '',
    address: all.address || '',
    bkashNo: all.bkash_no || '',
    nagadNo: all.nagad_no || '',
    bkashGateway: all.bkash_pay_mode === 'gateway' && !!(all.bkash_username && all.bkash_password && all.bkash_app_key && all.bkash_app_secret),
    payMethods: { cod: all.pay_cod !== '0', bkash: all.pay_bkash !== '0', nagad: all.pay_nagad !== '0' },
    nagadGateway: all.nagad_pay_mode === 'gateway' && !!(all.nagad_merchant_id && all.nagad_private_key && all.nagad_public_key),
    deliveryInside: Number(all.delivery_inside || 60),
    deliveryOutside: Number(all.delivery_outside || 120),
    aboutText: all.about_text || '',
    hours: all.hours || '',
    trustItems: safeJson<unknown[]>(all.trust_items, []),
    identifyPoints: safeJson<unknown[]>(all.identify_points, []),
    secTitleProducts: all.sec_title_products || '',
    secTitlePackages: all.sec_title_packages || '',
    secTitleIdentify: all.sec_title_identify || '',
    secTitleReviews: all.sec_title_reviews || '',
    secTitleFaq: all.sec_title_faq || '',
    announcement: all.announcement || '',
    heroTitle: all.hero_title || '',
    heroHeadline: all.hero_headline || '',
    heroCtaText: all.hero_cta_text || '',
    heroCtaLink: all.hero_cta_link || '',
    heroSub: all.hero_sub || '',
    heroImage: all.hero_image || '',
    heroImage2: all.hero_image_2 || '',
    popupEnabled: all.popup_enabled === '1',
    popupImage: all.popup_image || '',
    popupTitle: all.popup_title || '',
    popupSub: all.popup_sub || '',
    popupLink: all.popup_link || '',
    heroTag: all.hero_tag || '',
    statsList: all.stats_list || '',
    offerTitle: all.offer_title || '',
    offerSub: all.offer_sub || '',
    offerImage: all.offer_image || '',
    whyTitle: all.why_title || '',
    facebookUrl: all.facebook_url || '',
    instagramUrl: all.instagram_url || '',
    youtubeUrl: all.youtube_url || '',
    footerQuickTitle: all.footer_quick_title || 'Quick Links',
    footerImpTitle: all.footer_imp_title || 'Important Links',
    showReviews: sections.reviews,
    showFaq: sections.faq,
    secTitleCategories: all.sec_title_categories || 'Featured Categories',
    secTitleTopselling: all.sec_title_topselling || 'Top Selling Products',
    secTitleJustforyou: all.sec_title_justforyou || 'Just For You',
    sections,
    theme,
    hasCustomFont: !!all.font_mime,
    hasLogo: !!all.logo_mime,
  };
}

export function safeJson<T>(v: string | undefined, fallback: T): T {
  if (!v) return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}
