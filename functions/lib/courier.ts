// কুরিয়ার ইন্টিগ্রেশন — Pathao ও Steadfast-এর অফিসিয়াল API দিয়ে সরাসরি
// অ্যাডমিন প্যানেল থেকে পার্সেল বুকিং। ক্রেডেনশিয়াল আসে settings থেকে
// (দোকানের মালিক নিজের মার্চেন্ট অ্যাকাউন্টের তথ্য বসান)।
import { getSettings } from './settings';
import type { Env } from './types';

export interface CourierOrder {
  orderNo: string;
  name: string;
  phone: string;
  address: string;
  total: number;
  paymentMethod: string;
  itemsQty: number;
  itemsText: string;
}

const PATHAO_BASE = 'https://api-hermes.pathao.com';
const STEADFAST_BASE = 'https://portal.steadfast.com.bd/api/v1';
const STEADFAST_ALT = 'https://portal.packzy.com/api/v1'; // Steadfast-এর অফিসিয়াল বিকল্প হোস্ট (একই API)

type Settings = Record<string, string>;

async function fetchJson(url: string, init: RequestInit): Promise<{ status: number; data: Record<string, unknown> }> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error('Could not reach the courier server — it may be an internet/server issue.');
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    /* JSON নয় — স্ট্যাটাস দিয়েই বুঝতে হবে */
  }
  return { status: res.status, data };
}

function errMsg(data: Record<string, unknown>, fallback: string): string {
  const d = data as { message?: unknown; errors?: unknown };
  if (typeof d.message === 'string' && d.message) return d.message;
  if (d.errors && typeof d.errors === 'object') {
    const first = Object.values(d.errors as Record<string, unknown>)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
    if (typeof first === 'string') return first;
  }
  return fallback;
}

/* ── Pathao ── */

async function pathaoToken(s: Settings): Promise<string> {
  const payload: Record<string, unknown> = {
    client_id: s.pathao_client_id,
    grant_type: 'password',
    username: s.pathao_username,
  };
  payload['client_secret'] = s['pathao_client_secret'];
  payload['password'] = s['pathao_password'];
  const { status, data } = await fetchJson(`${PATHAO_BASE}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const token = (data as { access_token?: unknown }).access_token;
  if (status !== 200 || typeof token !== 'string' || !token) {
    throw new Error('Pathao login failed: ' + errMsg(data, 'Check the credentials and try again.'));
  }
  return token;
}

export async function createPathaoOrder(s: Settings, o: CourierOrder, weightKg: number): Promise<{ consignmentId: string; status: string }> {
  const token = await pathaoToken(s);
  const cod = o.paymentMethod === 'cod' ? Math.max(0, Math.floor(o.total)) : 0;
  const { status, data } = await fetchJson(`${PATHAO_BASE}/aladdin/api/v1/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({
      store_id: Number(s.pathao_store_id),
      merchant_order_id: o.orderNo,
      recipient_name: o.name.slice(0, 100),
      recipient_phone: o.phone.replace(/\D/g, '').slice(-11),
      recipient_address: o.address.slice(0, 220),
      delivery_type: 48,
      item_type: 2,
      item_quantity: Math.max(1, o.itemsQty),
      item_weight: Math.min(10, Math.max(0.5, weightKg || 0.5)),
      amount_to_collect: cod,
      item_description: o.itemsText.slice(0, 200),
    }),
  });
  const d = (data as { data?: { consignment_id?: unknown; order_status?: unknown } }).data || {};
  if ((status !== 200 && status !== 201) || typeof d.consignment_id !== 'string' || !d.consignment_id) {
    throw new Error('Pathao order creation failed: ' + errMsg(data, `HTTP ${status}`));
  }
  return { consignmentId: d.consignment_id, status: typeof d.order_status === 'string' ? d.order_status : '' };
}

export async function pathaoOrderStatus(s: Settings, consignmentId: string): Promise<string> {
  const token = await pathaoToken(s);
  const { status, data } = await fetchJson(`${PATHAO_BASE}/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`, {
    headers: { accept: 'application/json', authorization: `Bearer ${token}` },
  });
  const d = (data as { data?: { order_status?: unknown } }).data || {};
  if (status !== 200 || typeof d.order_status !== 'string') {
    throw new Error('Could not get Pathao status: ' + errMsg(data, `HTTP ${status}`));
  }
  return d.order_status;
}

/* ── Steadfast ── */

function sfHeaders(s: Settings): Record<string, string> {
  return { 'content-type': 'application/json', 'Api-Key': s.steadfast_api_key, 'Secret-Key': s.steadfast_secret_key };
}

async function sfFetch(path: string, init: RequestInit): Promise<{ status: number; data: Record<string, unknown> }> {
  // মূল হোস্টে সার্ভার-এরর (5xx) বা যোগাযোগ ব্যর্থ হলে অফিসিয়াল বিকল্প হোস্টে আবার চেষ্টা
  try {
    const r = await fetchJson(`${STEADFAST_BASE}${path}`, init);
    if (r.status < 500) return r;
  } catch { /* বিকল্প হোস্টে যাওয়া হবে */ }
  return fetchJson(`${STEADFAST_ALT}${path}`, init);
}

export async function createSteadfastOrder(s: Settings, o: CourierOrder): Promise<{ consignmentId: string; status: string }> {
  const cod = o.paymentMethod === 'cod' ? Math.max(0, Math.floor(o.total)) : 0;
  const { status, data } = await sfFetch('/create_order', {
    method: 'POST',
    headers: sfHeaders(s),
    body: JSON.stringify({
      invoice: o.orderNo,
      recipient_name: o.name.slice(0, 100),
      recipient_phone: o.phone.replace(/\D/g, '').slice(-11),
      recipient_address: o.address.slice(0, 250),
      cod_amount: cod,
      note: '',
      item_description: o.itemsText.slice(0, 200),
    }),
  });
  const c = (data as { consignment?: { consignment_id?: unknown; status?: unknown } }).consignment || {};
  const cid = c.consignment_id;
  if (status !== 200 || (typeof cid !== 'string' && typeof cid !== 'number') || !cid) {
    throw new Error('Steadfast order creation failed: ' + errMsg(data, `HTTP ${status}`));
  }
  return { consignmentId: String(cid), status: typeof c.status === 'string' ? c.status : '' };
}

export async function steadfastOrderStatus(s: Settings, consignmentId: string): Promise<string> {
  const { status, data } = await sfFetch(`/status_by_cid/${encodeURIComponent(consignmentId)}`, {
    headers: sfHeaders(s),
  });
  const st = (data as { delivery_status?: unknown }).delivery_status;
  if (status !== 200 || typeof st !== 'string') {
    throw new Error('Could not get Steadfast status: ' + errMsg(data, `HTTP ${status}`));
  }
  return st;
}

/* ── 공통 যাচাই ── */

export function courierCredsError(s: Settings, courier: string): string | null {
  if (courier === 'pathao') {
    if (!s.pathao_client_id || !s.pathao_client_secret || !s.pathao_username || !s.pathao_password || !s.pathao_store_id) {
      return 'Enter all Pathao details (Client ID, Secret, Username, Password, Store ID) in Settings → Courier first.';
    }
    return null;
  }
  if (courier === 'steadfast') {
    if (!s.steadfast_api_key || !s.steadfast_secret_key) {
      return 'Enter the Steadfast Api-Key and Secret-Key in Settings → Courier first.';
    }
    return null;
  }
  return 'Please choose a valid courier.';
}

export async function loadCourierSettings(env: Env): Promise<Settings> {
  return getSettings(env, [
    'pathao_client_id', 'pathao_client_secret', 'pathao_username', 'pathao_password', 'pathao_store_id',
    'steadfast_api_key', 'steadfast_secret_key',
  ]);
}
