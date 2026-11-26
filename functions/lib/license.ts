// লাইসেন্স — Toiri Tech-এর সার্ভারে যাচাই (T0 সিস্টেম)
// সেটআপের সময় একবার চালু হয়; রসিদ (key + domain + signature) নিজের DB-তে থাকে।
import { sha256Hex } from './crypto';

export const LICENSE_API = 'https://toiri.tech/api/license/activate';

export interface LicenseReceipt {
  key: string;
  domain: string;
  buyerName: string;
  orderNo: string;
  templates: string[];
  activatedAt: string;
  signature: string;
}

export async function activateLicense(key: string, domain: string): Promise<{ ok: true; license: LicenseReceipt } | { ok: false; message: string }> {
  let res: Response;
  try {
    res = await fetch(LICENSE_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key, domain }),
    });
  } catch {
    return { ok: false, message: 'Could not reach the license server — check the internet connection and try again.' };
  }
  let data: { ok?: boolean; message?: string; license?: LicenseReceipt } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    /* ignore */
  }
  if (res.ok && data.ok && data.license) return { ok: true, license: data.license };
  return { ok: false, message: data.message || 'Could not verify the license — check the key and try again.' };
}

/** সংরক্ষিত রসিদ ঠিক আছে কিনা — signature = sha256(key + ':' + domain) */
export async function verifyStoredReceipt(key: string, domain: string, signature: string): Promise<boolean> {
  if (!key || !domain || !signature) return false;
  const expect = await sha256Hex(`${key}:${domain}`);
  return expect === signature;
}
