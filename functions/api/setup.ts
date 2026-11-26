// POST /api/setup — প্রথম সেটআপ: লাইসেন্স চালু + অ্যাডমিন অ্যাকাউন্ট তৈরি (একবারই)
//                  — সেটআপ হয়ে গেলে: এই ডোমেইনের জন্য লাইসেন্স পুনঃঅ্যাক্টিভেশন (ডোমেইন বদলের পর)
// GET  /api/setup — সেটআপ/লাইসেন্সের অবস্থা (স্টোরফ্রন্ট/অ্যাডমিন গার্ডের জন্য)
import { json, err, readJson } from '../lib/http';
import { hashPassword } from '../lib/password';
import { createAdminSession, adminCookieHeader } from '../lib/admin';
import { activateLicense, verifyStoredReceipt } from '../lib/license';
import { getSettings, setSettings } from '../lib/settings';
import { ensureSchema, gateState } from '../lib/bootstrap';
import type { Env } from '../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  await ensureSchema(env).catch(() => {});
  const gate = await gateState(env, new URL(request.url).hostname);
  return json({ ok: true, setupDone: gate.hasAdmin, licensed: gate.licensed });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  await ensureSchema(env).catch(() => {});
  const body = await readJson<{ shopName?: unknown; username?: unknown; password?: unknown; licenseKey?: unknown; domain?: unknown }>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const licenseKey = String(body.licenseKey ?? '').trim().toUpperCase();
  // ডোমেইন: ফর্মে দিলে সেটি, নাহলে এই অনুরোধের হোস্ট
  const host = new URL(request.url).hostname.replace(/^www\./, '');
  const domain = String(body.domain ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '') || host;
  if (!licenseKey) return err(400, 'invalid', 'Enter your license key — you received it in your Toiri Tech dashboard after purchase.');

  const existing = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first<{ n: number }>();
  if ((existing?.n ?? 0) > 0) {
    // ── পুনঃঅ্যাক্টিভেশন: অ্যাডমিন আগেই আছে; শুধু এই ডোমেইনের লাইসেন্স রসিদ নবায়ন ──
    const gate = await gateState(env, new URL(request.url).hostname);
    if (gate.licensed) return err(409, 'already_setup', 'Setup is already complete — please log in to the admin panel.');
    const act = await activateLicense(licenseKey, domain);
    if (!act.ok) return err(400, 'license_failed', act.message);
    const lic = act.license;
    const verified = await verifyStoredReceipt(lic.key, lic.domain, lic.signature);
    if (!verified) return err(400, 'license_failed', 'Could not verify the license receipt — please try again.');
    await setSettings(env, {
      license_key: lic.key,
      license_domain: lic.domain,
      license_signature: lic.signature,
      license_buyer: lic.buyerName,
      license_activated_at: lic.activatedAt,
      setup_done: '1',
    });
    return json({ ok: true, domain: lic.domain, reactivated: true });
  }

  const shopName = String(body.shopName ?? '').trim();
  const username = String(body.username ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (shopName.length < 2) return err(400, 'invalid', 'Please enter your shop name.');
  if (username.length < 3) return err(400, 'invalid', 'Username must be at least 3 characters.');
  if (password.length < 8) return err(400, 'invalid', 'Password must be at least 8 characters.');

  // ১) লাইসেন্স চালু (Toiri Tech সার্ভারে) — ব্যর্থ হলে সেটআপ থামবে
  const act = await activateLicense(licenseKey, domain);
  if (!act.ok) return err(400, 'license_failed', act.message);
  const lic = act.license;
  const verified = await verifyStoredReceipt(lic.key, lic.domain, lic.signature);
  if (!verified) return err(400, 'license_failed', 'Could not verify the license receipt — please try again.');

  // ২) অ্যাডমিন তৈরি + সেটিংসে রসিদ সংরক্ষণ
  const pwHash = await hashPassword(password);
  const ins = await env.DB.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)')
    .bind(username, pwHash)
    .run();
  const adminId = Number(ins.meta.last_row_id);
  await setSettings(env, {
    shop_name: shopName,
    license_key: lic.key,
    license_domain: lic.domain,
    license_signature: lic.signature,
    license_buyer: lic.buyerName,
    license_activated_at: lic.activatedAt,
    setup_done: '1',
  });

  const token = await createAdminSession(env, adminId);
  return json({ ok: true, domain: lic.domain }, 200, { 'set-cookie': adminCookieHeader(token) });
};
