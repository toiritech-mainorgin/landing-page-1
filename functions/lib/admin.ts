// অ্যাডমিন অথ — কুকি: shop_admin (৭ দিন); DB-তে টোকেনের হ্যাশ মাত্র
import { sha256Hex, randomToken } from './crypto';
import { err } from './http';
import type { Env, AdminRow } from './types';

export const ADMIN_COOKIE = 'shop_admin';
export const ADMIN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function adminCookieHeader(token: string): string {
  const maxAge = Math.floor(ADMIN_TTL_MS / 1000);
  return `${ADMIN_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export function clearAdminCookieHeader(): string {
  return `${ADMIN_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export async function createAdminSession(env: Env, adminId: number): Promise<string> {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await env.DB.prepare('INSERT INTO admin_sessions (token_hash, admin_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, adminId, now, now + ADMIN_TTL_MS)
    .run();
  return token;
}

export async function destroyAdminSession(env: Env, request: Request): Promise<void> {
  const token = readCookie(request, ADMIN_COOKIE);
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function getSessionAdmin(env: Env, request: Request): Promise<AdminRow | null> {
  const token = readCookie(request, ADMIN_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    'SELECT s.expires_at AS _exp, a.* FROM admin_sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = ?'
  )
    .bind(tokenHash)
    .first<{ _exp: number } & AdminRow>();
  if (!row) return null;
  if (row._exp < Date.now()) {
    await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return row;
}

export async function requireAdmin(
  env: Env,
  request: Request
): Promise<{ admin: AdminRow } | { response: Response }> {
  const admin = await getSessionAdmin(env, request);
  if (!admin) return { response: err(401, 'unauthorized', 'Not logged in as admin — please log in first.') };
  return { admin };
}
