/* Nagad Payment Gateway (merchant) — Nagad Online Payment API v3.3 spec.
   Flow: initialize -> complete (returns Nagad's hosted callBackUrl) -> customer pays on
   Nagad's own page -> Nagad redirects to our callback -> we verify server-side -> Paid.
   Crypto per spec: RSA PKCS#1 v1.5 encryption of sensitiveData with Nagad's public key,
   SHA1withRSA signatures with the merchant's private key. WebCrypto cannot do PKCS#1 v1.5
   encryption, so RSA runs on BigInt here (keys parsed from PEM or raw Base64 DER). */

import { getSettings } from './settings';
import type { Env } from './types';

type Settings = Record<string, string>;

export interface NagadCfg {
  merchantId: string;
  accountNumber: string;
  privateKey: RsaPrivate;
  nagadPublicKey: RsaPublic;
  base: string;
}

interface RsaPublic { n: bigint; e: bigint; k: number }
interface RsaPrivate { n: bigint; d: bigint; k: number }

/* ── byte / bigint helpers ── */
function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/[^A-Za-z0-9+/=]/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function bytesToBig(bytes: Uint8Array): bigint {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}
function bigToBytes(v: bigint, k: number): Uint8Array {
  const out = new Uint8Array(k);
  let x = v;
  for (let i = k - 1; i >= 0 && x > 0n; i--) { out[i] = Number(x & 0xffn); x >>= 8n; }
  return out;
}
function modexp(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

/* ── minimal DER reader (just enough for RSA keys) ── */
interface Tlv { tag: number; start: number; headerLen: number; len: number; end: number }
function readTlv(buf: Uint8Array, off: number): Tlv {
  const tag = buf[off];
  let len = buf[off + 1];
  let headerLen = 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i++) len = (len << 8) | buf[off + 2 + i];
    headerLen = 2 + n;
  }
  return { tag, start: off, headerLen, len, end: off + headerLen + len };
}
function children(buf: Uint8Array, seq: Tlv): Tlv[] {
  const out: Tlv[] = [];
  let off = seq.start + seq.headerLen;
  while (off < seq.end) { const t = readTlv(buf, off); out.push(t); off = t.end; }
  return out;
}
function intVal(buf: Uint8Array, t: Tlv): bigint {
  return bytesToBig(buf.subarray(t.start + t.headerLen, t.end));
}
function keyBytes(input: string): Uint8Array {
  const cleaned = String(input || '').replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '');
  return b64ToBytes(cleaned);
}

export function parseRsaPublic(input: string): RsaPublic {
  const der = keyBytes(input);
  const top = readTlv(der, 0);
  if (top.tag !== 0x30) throw new Error('Invalid public key format.');
  const parts = children(der, top);
  // SPKI: [algorithm SEQUENCE, BIT STRING { SEQUENCE { n, e } }]
  if (parts.length === 2 && parts[0].tag === 0x30 && parts[1].tag === 0x03) {
    const bitStr = parts[1];
    const inner = readTlv(der, bitStr.start + bitStr.headerLen + 1); // skip unused-bits byte
    const ints = children(der, inner);
    const n = intVal(der, ints[0]);
    return { n, e: intVal(der, ints[1]), k: Math.ceil(n.toString(2).length / 8) };
  }
  // PKCS#1: SEQUENCE { n, e }
  if (parts.length === 2 && parts[0].tag === 0x02) {
    const n = intVal(der, parts[0]);
    return { n, e: intVal(der, parts[1]), k: Math.ceil(n.toString(2).length / 8) };
  }
  throw new Error('Could not read the RSA public key — paste the full key (PEM or Base64).');
}

export function parseRsaPrivate(input: string): RsaPrivate {
  const der = keyBytes(input);
  const top = readTlv(der, 0);
  if (top.tag !== 0x30) throw new Error('Invalid private key format.');
  const parts = children(der, top);
  // PKCS#8: [version, algorithm SEQUENCE, OCTET STRING { PKCS#1 key }]
  if (parts.length >= 3 && parts[1].tag === 0x30 && parts[2].tag === 0x04) {
    const oct = parts[2];
    const innerDer = der.subarray(oct.start + oct.headerLen, oct.end);
    const inner = readTlv(innerDer, 0);
    const ints = children(innerDer, inner);
    const n = intVal(innerDer, ints[1]);
    return { n, d: intVal(innerDer, ints[3]), k: Math.ceil(n.toString(2).length / 8) };
  }
  // PKCS#1: SEQUENCE { version, n, e, d, ... }
  if (parts.length >= 4 && parts[1].tag === 0x02) {
    const n = intVal(der, parts[1]);
    return { n, d: intVal(der, parts[3]), k: Math.ceil(n.toString(2).length / 8) };
  }
  throw new Error('Could not read the RSA private key — paste the full key (PEM or Base64).');
}

/* ── PKCS#1 v1.5 operations ── */
function padType2(msg: Uint8Array, k: number): Uint8Array {
  if (msg.length > k - 11) throw new Error('Data too long for the RSA key size.');
  const out = new Uint8Array(k);
  out[0] = 0x00; out[1] = 0x02;
  const psLen = k - msg.length - 3;
  const rnd = new Uint8Array(psLen);
  crypto.getRandomValues(rnd);
  for (let i = 0; i < psLen; i++) out[2 + i] = rnd[i] === 0 ? 0x5a : rnd[i];
  out[2 + psLen] = 0x00;
  out.set(msg, 3 + psLen);
  return out;
}
function padType1(digestInfo: Uint8Array, k: number): Uint8Array {
  const out = new Uint8Array(k);
  out[0] = 0x00; out[1] = 0x01;
  const psLen = k - digestInfo.length - 3;
  for (let i = 0; i < psLen; i++) out[2 + i] = 0xff;
  out[2 + psLen] = 0x00;
  out.set(digestInfo, 3 + psLen);
  return out;
}
export function rsaEncrypt(pub: RsaPublic, msg: Uint8Array): string {
  const block = padType2(msg, pub.k);
  return bytesToB64(bigToBytes(modexp(bytesToBig(block), pub.e, pub.n), pub.k));
}
export function rsaDecrypt(priv: RsaPrivate, b64: string): Uint8Array {
  const ct = b64ToBytes(b64);
  const block = bigToBytes(modexp(bytesToBig(ct), priv.d, priv.n), priv.k);
  if (block[0] !== 0x00 || block[1] !== 0x02) throw new Error('Decryption failed — the keys do not match.');
  let i = 2;
  while (i < block.length && block[i] !== 0x00) i++;
  if (i >= block.length) throw new Error('Decryption failed — bad padding.');
  return block.subarray(i + 1);
}
const SHA1_DIGEST_INFO = new Uint8Array([0x30, 0x21, 0x30, 0x09, 0x06, 0x05, 0x2b, 0x0e, 0x03, 0x02, 0x1a, 0x05, 0x00, 0x04, 0x14]);
async function sha1(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-1', data as BufferSource));
}
export async function rsaSignSha1(priv: RsaPrivate, msg: Uint8Array): Promise<string> {
  const digest = await sha1(msg);
  const t = new Uint8Array(SHA1_DIGEST_INFO.length + digest.length);
  t.set(SHA1_DIGEST_INFO); t.set(digest, SHA1_DIGEST_INFO.length);
  const block = padType1(t, priv.k);
  return bytesToB64(bigToBytes(modexp(bytesToBig(block), priv.d, priv.n), priv.k));
}
export async function rsaVerifySha1(pub: RsaPublic, msg: Uint8Array, sigB64: string): Promise<boolean> {
  try {
    const sig = b64ToBytes(sigB64);
    const block = bigToBytes(modexp(bytesToBig(sig), pub.e, pub.n), pub.k);
    const digest = await sha1(msg);
    const t = new Uint8Array(SHA1_DIGEST_INFO.length + digest.length);
    t.set(SHA1_DIGEST_INFO); t.set(digest, SHA1_DIGEST_INFO.length);
    const expected = padType1(t, pub.k);
    if (block.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < block.length; i++) diff |= block[i] ^ expected[i];
    return diff === 0;
  } catch { return false; }
}

/* ── Nagad API ── */
const BASES: Record<string, string> = {
  sandbox: 'http://sandbox.mynagad.com:10080',
  live: 'https://api.mynagad.com',
};
const CTX = '/remote-payment-gateway-1.0';

export function nagadCfgFrom(v: Settings): NagadCfg | null {
  if ((v.nagad_pay_mode || 'manual') !== 'gateway') return null;
  if (!v.nagad_merchant_id || !v.nagad_private_key || !v.nagad_public_key) return null;
  try {
    return {
      merchantId: v.nagad_merchant_id.trim(),
      accountNumber: (v.nagad_merchant_number || '').trim(),
      privateKey: parseRsaPrivate(v.nagad_private_key),
      nagadPublicKey: parseRsaPublic(v.nagad_public_key),
      base: v.nagad_base_override || BASES[v.nagad_env === 'live' ? 'live' : 'sandbox'],
    };
  } catch { return null; }
}

export async function nagadConfig(env: Env): Promise<NagadCfg | null> {
  const s = await getSettings(env);
  if (s.nagad_pay_mode !== 'gateway') return null;
  return nagadCfgFrom(s);
}

function dateTimeStr(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function challengeStr(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
function kmHeaders(ip: string): Record<string, string> {
  return {
    'content-type': 'application/json',
    accept: 'application/json',
    'X-KM-Api-Version': 'v-0.2.0',
    'X-KM-Client-Type': 'PC_WEB',
    'X-KM-IP-V4': ip || '127.0.0.1',
  };
}
async function fetchJson(url: string, init: RequestInit): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(url, init);
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) as Record<string, unknown> }; }
  catch { return { status: res.status, data: { message: text.slice(0, 200) } }; }
}
function nagadErr(data: Record<string, unknown>, fallback: string): string {
  if (typeof data.message === 'string' && data.message) return data.message;
  if (typeof data.reason === 'string' && data.reason) return `Nagad error ${data.reason}`;
  return fallback;
}
const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);

export interface NagadInitResult { paymentReferenceId: string; challenge: string }

export async function nagadInitialize(cfg: NagadCfg, orderId: string, ip: string): Promise<NagadInitResult> {
  const dateTime = dateTimeStr();
  const challenge = challengeStr();
  const plain = JSON.stringify({ merchantId: cfg.merchantId, dateTime, orderId, challenge });
  const body = {
    accountNumber: cfg.accountNumber,
    dateTime,
    sensitiveData: rsaEncrypt(cfg.nagadPublicKey, enc(plain)),
    signature: await rsaSignSha1(cfg.privateKey, enc(plain)),
  };
  const { status, data } = await fetchJson(
    `${cfg.base}${CTX}/api/dfs/check-out/initialize/${encodeURIComponent(cfg.merchantId)}/${encodeURIComponent(orderId)}?locale=en`,
    { method: 'POST', headers: kmHeaders(ip), body: JSON.stringify(body) },
  );
  if (status !== 200 || typeof data.sensitiveData !== 'string') {
    throw new Error('Nagad initialize failed: ' + nagadErr(data, `HTTP ${status}`));
  }
  const plainRes = dec(rsaDecrypt(cfg.privateKey, String(data.sensitiveData)));
  if (typeof data.signature === 'string') {
    const okSig = await rsaVerifySha1(cfg.nagadPublicKey, enc(plainRes), String(data.signature));
    if (!okSig) throw new Error('Nagad initialize failed: response signature did not verify.');
  }
  const parsed = JSON.parse(plainRes) as { paymentReferenceId?: string; challenge?: string };
  if (!parsed.paymentReferenceId) throw new Error('Nagad initialize failed: no payment reference returned.');
  return { paymentReferenceId: parsed.paymentReferenceId, challenge: parsed.challenge || challenge };
}

export async function nagadComplete(cfg: NagadCfg, init: NagadInitResult, orderId: string, amount: number, callbackURL: string, ip: string): Promise<string> {
  const plain = JSON.stringify({ merchantId: cfg.merchantId, orderId, currencyCode: '050', amount, challenge: init.challenge });
  const body = {
    sensitiveData: rsaEncrypt(cfg.nagadPublicKey, enc(plain)),
    signature: await rsaSignSha1(cfg.privateKey, enc(plain)),
    merchantCallbackURL: callbackURL,
    additionalMerchantInfo: {},
  };
  const { status, data } = await fetchJson(
    `${cfg.base}${CTX}/api/dfs/check-out/complete/${encodeURIComponent(init.paymentReferenceId)}`,
    { method: 'POST', headers: kmHeaders(ip), body: JSON.stringify(body) },
  );
  let payload = data;
  if (typeof data.sensitiveData === 'string') {
    payload = JSON.parse(dec(rsaDecrypt(cfg.privateKey, String(data.sensitiveData)))) as Record<string, unknown>;
  }
  const url = payload.callBackUrl;
  if (status !== 200 || typeof url !== 'string' || !url) {
    throw new Error('Nagad checkout failed: ' + nagadErr(payload, `HTTP ${status}`));
  }
  return url;
}

export interface NagadVerifyResult { status: string; amount: number; issuerRef: string; orderId: string }
export async function nagadVerify(cfg: NagadCfg, paymentRefId: string, ip: string): Promise<NagadVerifyResult> {
  const { status, data } = await fetchJson(
    `${cfg.base}${CTX}/api/dfs/verify/payment/${encodeURIComponent(paymentRefId)}`,
    { method: 'GET', headers: kmHeaders(ip) },
  );
  if (status !== 200) throw new Error('Nagad verify failed: ' + nagadErr(data, `HTTP ${status}`));
  return {
    status: String(data.status || ''),
    amount: Number(data.amount || 0),
    issuerRef: String(data.issuerPaymentRefNo || ''),
    orderId: String(data.orderId || ''),
  };
}
