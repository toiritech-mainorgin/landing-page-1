// ডেলিভারি বিল্ড — প্রথম-রান বুটস্ট্র্যাপ + লাইসেন্স গেট
// ফাঁকা D1 পেলে পুরো স্কিমা নিজে তৈরি করে; সেটআপ/লাইসেন্স না থাকলে সাইট লক থাকে।
import { SCHEMA_SQL } from './schema_sql';
import { getSettings } from './settings';
import { verifyStoredReceipt } from './license';
import type { Env } from './types';

let schemaPromise: Promise<void> | null = null;

/** স্কিমা না থাকলে তৈরি করে (একবারই; আইসোলেটে ক্যাশ থাকে) */
export function ensureSchema(env: Env): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const row = await env.DB.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'settings'"
      ).first<{ name: string }>();
      if (row) return; // স্কিমা আগেই আছে
      // D1 exec() বহু-লাইনের স্টেটমেন্ট ভেঙে ফেলে — তাই স্টেটমেন্ট ধরে ধরে batch চালাই
      const stmts = SCHEMA_SQL.split(/;\s*(?:\r?\n|$)/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
        .map((s) => env.DB.prepare(s));
      for (let i = 0; i < stmts.length; i += 50) {
        await env.DB.batch(stmts.slice(i, i + 50));
      }
    })().catch((e) => {
      schemaPromise = null; // ব্যর্থ হলে পরের রিকোয়েস্টে আবার চেষ্টা হবে
      throw e;
    });
  }
  return schemaPromise;
}

export interface GateState {
  hasAdmin: boolean;
  licensed: boolean;
}

const normHost = (h: string) => h.toLowerCase().replace(/^www\./, '');

/** গেটের অবস্থা: অ্যাডমিন আছে কিনা + এই হোস্টের জন্য লাইসেন্স বৈধ কিনা */
export async function gateState(env: Env, hostname: string): Promise<GateState> {
  let hasAdmin = false;
  try {
    const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first<{ n: number }>();
    hasAdmin = (r?.n ?? 0) > 0;
  } catch {
    hasAdmin = false;
  }
  let licensed = false;
  if (hasAdmin) {
    try {
      const s = await getSettings(env, ['license_key', 'license_domain', 'license_signature']);
      const dom = normHost(s.license_domain || '');
      licensed =
        !!dom &&
        dom === normHost(hostname) &&
        (await verifyStoredReceipt(s.license_key || '', s.license_domain || '', s.license_signature || ''));
    } catch {
      licensed = false;
    }
  }
  return { hasAdmin, licensed };
}
