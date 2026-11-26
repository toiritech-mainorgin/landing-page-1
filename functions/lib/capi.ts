// Meta Conversions API (server-side tracking) — অর্ডার হলে সার্ভার থেকে Purchase ইভেন্ট পাঠায়।
// Browser pixel-এর সাথে একই event_id ব্যবহার হয়, তাই Meta নিজেই dedupe করে (ডাবল কাউন্ট হয় না)।
import type { Env } from './types';

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface CapiPurchase {
  orderNo: string;
  total: number;
  itemIds: string[];
  contents: { id: string; quantity: number; item_price: number }[];
  numItems: number;
  name: string;
  phone: string;
  ip: string;
  userAgent: string;
  sourceUrl: string;
  fbp?: string;
  fbc?: string;
}

// কখনো throw করে না — ট্র্যাকিং ব্যর্থ হলেও অর্ডার সফল থাকবে।
export async function sendMetaPurchase(env: Env, s: Record<string, string>, p: CapiPurchase): Promise<void> {
  try {
    if (s.trk_meta_capi_on !== '1') return;
    const pixelId = String(s.trk_meta_pixel_id || '').trim();
    const token = String(s.trk_meta_token || '').trim();
    if (!pixelId || !token) return;

    const userData: Record<string, unknown> = {};
    if (p.phone) userData.ph = [await sha256Hex(p.phone.replace(/\D/g, ''))];
    const nameParts = p.name.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (nameParts[0]) userData.fn = [await sha256Hex(nameParts[0])];
    if (nameParts.length > 1) userData.ln = [await sha256Hex(nameParts[nameParts.length - 1])];
    if (p.ip) userData.client_ip_address = p.ip;
    if (p.userAgent) userData.client_user_agent = p.userAgent;
    if (p.fbp) userData.fbp = p.fbp;
    if (p.fbc) userData.fbc = p.fbc;

    const payload: Record<string, unknown> = {
      data: [
        {
          event_name: 'Purchase',
          event_time: Math.floor(Date.now() / 1000),
          event_id: 'purchase_' + p.orderNo,
          event_source_url: p.sourceUrl,
          action_source: 'website',
          user_data: userData,
          custom_data: {
            value: p.total,
            currency: 'BDT',
            content_ids: p.itemIds,
            contents: p.contents,
            num_items: p.numItems,
            content_type: 'product',
            order_id: p.orderNo,
          },
        },
      ],
      access_token: token,
    };
    const testCode = String(s.trk_meta_test_code || '').trim();
    if (testCode) payload.test_event_code = testCode;

    await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // নীরব — ট্র্যাকিংয়ের জন্য অর্ডার আটকাবে না
  }
}
