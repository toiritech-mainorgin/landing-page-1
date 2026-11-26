// বিকাশ Tokenized Checkout — মার্চেন্ট গেটওয়ে ইন্টিগ্রেশন
// ক্রেডেনশিয়াল ক্রেতার নিজের settings-এ থাকে; টাকা সরাসরি তার মার্চেন্ট অ্যাকাউন্টে যায়।
import { getSettings, setSettings } from './settings';
import type { Env } from './types';

export interface BkashCfg {
  base: string;
  username: string;
  password: string;
  appKey: string;
  appSecret: string;
}

const BASES: Record<string, string> = {
  sandbox: 'https://tokenized.sandbox.bka.sh/v1.2.0-beta',
  live: 'https://tokenized.pay.bka.sh/v1.2.0-beta',
};

export function bkashCfgFrom(values: Record<string, string>): BkashCfg | null {
  const username = (values.bkash_username || '').trim();
  const password = values.bkash_password || '';
  const appKey = (values.bkash_app_key || '').trim();
  const appSecret = values.bkash_app_secret || '';
  if (!username || !password || !appKey || !appSecret) return null;
  const base = (values.bkash_base_override || '').trim() || BASES[values.bkash_env === 'live' ? 'live' : 'sandbox'];
  return { base, username, password, appKey, appSecret };
}

/** গেটওয়ে চালু + সব ক্রেডেনশিয়াল থাকলে কনফিগ, নইলে null */
export async function bkashConfig(env: Env): Promise<BkashCfg | null> {
  const s = await getSettings(env);
  if (s.bkash_pay_mode !== 'gateway') return null;
  return bkashCfgFrom(s);
}

interface BkashReply {
  id_token?: string;
  expires_in?: number;
  paymentID?: string;
  bkashURL?: string;
  trxID?: string;
  transactionStatus?: string;
  amount?: string;
  statusCode?: string;
  statusMessage?: string;
  errorCode?: string;
  errorMessage?: string;
}

async function call(cfg: BkashCfg, path: string, headers: Record<string, string>, body: unknown): Promise<BkashReply> {
  const r = await fetch(cfg.base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const d = (await r.json().catch(() => ({}))) as BkashReply;
  if (!r.ok) {
    throw new Error(d.statusMessage || d.errorMessage || 'bKash request failed (' + r.status + ').');
  }
  return d;
}

/** নতুন টোকেন আনা (ক্যাশ ছাড়া) — Test Connection ও ক্যাশ রিফ্রেশে লাগে */
export async function bkashRequestToken(cfg: BkashCfg): Promise<{ token: string; expiresIn: number }> {
  const d = await call(cfg, '/tokenized/checkout/token/grant',
    { username: cfg.username, password: cfg.password },
    { app_key: cfg.appKey, app_secret: cfg.appSecret });
  if (!d.id_token) throw new Error(d.statusMessage || 'bKash did not return a token — check the credentials.');
  return { token: d.id_token, expiresIn: Math.min(Number(d.expires_in || 3600), 3600) };
}

/** ক্যাশ করা টোকেন (৫৫ মিনিট পর্যন্ত) */
async function bkashToken(env: Env, cfg: BkashCfg): Promise<string> {
  const s = await getSettings(env, ['bkash_token', 'bkash_token_exp']);
  if (s.bkash_token && Number(s.bkash_token_exp || 0) > Date.now() + 60000) return s.bkash_token;
  const t = await bkashRequestToken(cfg);
  await setSettings(env, {
    bkash_token: t.token,
    bkash_token_exp: String(Date.now() + (t.expiresIn - 300) * 1000),
  });
  return t.token;
}

export async function bkashCreatePayment(
  env: Env,
  cfg: BkashCfg,
  opts: { amount: number; invoice: string; payerReference: string; callbackURL: string }
): Promise<{ paymentID: string; bkashURL: string }> {
  const token = await bkashToken(env, cfg);
  const d = await call(cfg, '/tokenized/checkout/create',
    { authorization: token, 'x-app-key': cfg.appKey },
    {
      mode: '0011',
      payerReference: opts.payerReference,
      callbackURL: opts.callbackURL,
      amount: String(opts.amount),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: opts.invoice,
    });
  if (!d.bkashURL || !d.paymentID) throw new Error(d.statusMessage || 'bKash could not start the payment.');
  return { paymentID: d.paymentID, bkashURL: d.bkashURL };
}

export async function bkashExecutePayment(env: Env, cfg: BkashCfg, paymentID: string): Promise<BkashReply> {
  const token = await bkashToken(env, cfg);
  return call(cfg, '/tokenized/checkout/execute',
    { authorization: token, 'x-app-key': cfg.appKey },
    { paymentID });
}

export async function bkashQueryPayment(env: Env, cfg: BkashCfg, paymentID: string): Promise<BkashReply> {
  const token = await bkashToken(env, cfg);
  return call(cfg, '/tokenized/checkout/payment/status',
    { authorization: token, 'x-app-key': cfg.appKey },
    { paymentID });
}
