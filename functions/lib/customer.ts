// কাস্টমার অথ — কুকি: shop_customer (৩০ দিন); DB-তে টোকেনের হ্যাশ মাত্র (অ্যাডমিন অথের একই প্যাটার্ন)
import { sha256Hex, randomToken } from './crypto';
import { err } from './http';
import { readCookie } from './admin';
import type { Env } from './types';

export const CUSTOMER_COOKIE = 'shop_customer';
export const CUSTOMER_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  email: string;
  password_hash: string;
  avatar?: string;
  created_at: string;
}

export function customerCookieHeader(token: string): string {
  const maxAge = Math.floor(CUSTOMER_TTL_MS / 1000);
  return `${CUSTOMER_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export function clearCustomerCookieHeader(): string {
  return `${CUSTOMER_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export async function createCustomerSession(env: Env, customerId: number): Promise<string> {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await env.DB.prepare('INSERT INTO customer_sessions (token_hash, customer_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, customerId, now, now + CUSTOMER_TTL_MS)
    .run();
  return token;
}

export async function destroyCustomerSession(env: Env, request: Request): Promise<void> {
  const token = readCookie(request, CUSTOMER_COOKIE);
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM customer_sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function getSessionCustomer(env: Env, request: Request): Promise<CustomerRow | null> {
  const token = readCookie(request, CUSTOMER_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    'SELECT s.expires_at AS _exp, c.* FROM customer_sessions s JOIN customers c ON c.id = s.customer_id WHERE s.token_hash = ?'
  )
    .bind(tokenHash)
    .first<{ _exp: number } & CustomerRow>();
  if (!row) return null;
  if (row._exp < Date.now()) {
    await env.DB.prepare('DELETE FROM customer_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return row;
}

export async function requireCustomer(
  env: Env,
  request: Request
): Promise<{ customer: CustomerRow } | { response: Response }> {
  const customer = await getSessionCustomer(env, request);
  if (!customer) return { response: err(401, 'login_required', 'Please sign in first.') };
  return { customer };
}

export function publicCustomer(c: CustomerRow): { id: number; name: string; phone: string; email: string; avatar: string; createdAt: string } {
  return { id: c.id, name: c.name, phone: c.phone, email: c.email, avatar: c.avatar || '', createdAt: c.created_at };
}
