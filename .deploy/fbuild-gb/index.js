var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// lib/http.ts
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders
    }
  });
}
__name(json, "json");
function err(status, code, message, extra = {}) {
  return json({ ok: false, error: code, message, ...extra }, status);
}
__name(err, "err");
async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
__name(readJson, "readJson");
function normalizePhone(v) {
  return String(v ?? "").replace(/[\s-]/g, "");
}
__name(normalizePhone, "normalizePhone");
function isValidBdPhone(v) {
  return /^01\d{9}$/.test(v);
}
__name(isValidBdPhone, "isValidBdPhone");

// lib/crypto.ts
async function sha256Hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256Hex, "sha256Hex");
function randomBytes(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}
__name(randomBytes, "randomBytes");
function randomToken(bytes = 32) {
  return Array.from(randomBytes(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(randomToken, "randomToken");
function randomOrderNo() {
  const a = randomBytes(4);
  const n = (a[0] << 24 | a[1] << 16 | a[2] << 8 | a[3]) >>> 0;
  return `ORD-${1e5 + n % 9e5}`;
}
__name(randomOrderNo, "randomOrderNo");

// lib/admin.ts
var ADMIN_COOKIE = "shop_admin";
var ADMIN_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
function readCookie(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}
__name(readCookie, "readCookie");
function adminCookieHeader(token) {
  const maxAge = Math.floor(ADMIN_TTL_MS / 1e3);
  return `${ADMIN_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
__name(adminCookieHeader, "adminCookieHeader");
function clearAdminCookieHeader() {
  return `${ADMIN_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}
__name(clearAdminCookieHeader, "clearAdminCookieHeader");
async function createAdminSession(env, adminId) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await env.DB.prepare("INSERT INTO admin_sessions (token_hash, admin_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(tokenHash, adminId, now, now + ADMIN_TTL_MS).run();
  return token;
}
__name(createAdminSession, "createAdminSession");
async function destroyAdminSession(env, request) {
  const token = readCookie(request, ADMIN_COOKIE);
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(tokenHash).run();
}
__name(destroyAdminSession, "destroyAdminSession");
async function getSessionAdmin(env, request) {
  const token = readCookie(request, ADMIN_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT s.expires_at AS _exp, a.* FROM admin_sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = ?"
  ).bind(tokenHash).first();
  if (!row) return null;
  if (row._exp < Date.now()) {
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return row;
}
__name(getSessionAdmin, "getSessionAdmin");
async function requireAdmin(env, request) {
  const admin = await getSessionAdmin(env, request);
  if (!admin) return { response: err(401, "unauthorized", "Not logged in as admin \u2014 please log in first.") };
  return { admin };
}
__name(requireAdmin, "requireAdmin");

// api/admin/products/video.ts
var CHUNK = 6e4;
var MAX_B64 = 112e5;
var MIMES = ["video/mp4", "video/webm"];
var onRequestPost = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const pid = String(body.productId ?? "").trim();
  if (!pid) return err(400, "bad_id", "Product ID is required.");
  const prod = await env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(pid).first();
  if (!prod) return err(404, "not_found", "Product not found.");
  if (body.start) {
    const mime = String(body.mime ?? "");
    if (!MIMES.includes(mime)) return err(400, "bad_mime", "Only MP4 or WebM videos are allowed.");
    await env.DB.batch([
      env.DB.prepare("DELETE FROM product_video_chunks WHERE product_id = ?").bind(pid),
      env.DB.prepare("DELETE FROM product_videos WHERE product_id = ?").bind(pid)
    ]);
    await env.DB.prepare("INSERT INTO product_videos (product_id, mime, size) VALUES (?, ?, 0)").bind(pid, mime).run();
    return json({ ok: true, started: true });
  }
  const chunks = Array.isArray(body.chunks) ? body.chunks : [];
  const startIdx = Math.max(0, Math.floor(Number(body.startIdx) || 0));
  const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM product_video_chunks WHERE product_id = ?").bind(pid).first();
  const totalAfter = ((existing?.n ?? 0) + chunks.length) * CHUNK;
  if (totalAfter > MAX_B64 + CHUNK) return err(413, "too_large", "Video too large \u2014 use a video under 8MB.");
  const stmts = chunks.map(
    (data, i) => env.DB.prepare("INSERT OR REPLACE INTO product_video_chunks (product_id, idx, data) VALUES (?, ?, ?)").bind(pid, startIdx + i, String(data))
  );
  if (stmts.length) await env.DB.batch(stmts);
  if (body.final) {
    const size = Math.max(0, Math.floor(Number(body.size) || 0));
    await env.DB.prepare("UPDATE product_videos SET size = ? WHERE product_id = ?").bind(size, pid).run();
    await env.DB.prepare("UPDATE products SET video = ? WHERE id = ?").bind("/api/product-video?id=" + encodeURIComponent(pid), pid).run();
    return json({ ok: true, done: true });
  }
  return json({ ok: true, received: chunks.length });
}, "onRequestPost");
var onRequestDelete = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const pid = new URL(request.url).searchParams.get("id") || "";
  if (!pid) return err(400, "bad_id", "Product ID is required.");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM product_video_chunks WHERE product_id = ?").bind(pid),
    env.DB.prepare("DELETE FROM product_videos WHERE product_id = ?").bind(pid),
    env.DB.prepare("UPDATE products SET video = '' WHERE id = ?").bind(pid)
  ]);
  return json({ ok: true });
}, "onRequestDelete");

// lib/settings.ts
async function getSettings(env, keys) {
  const out = {};
  let rows = [];
  if (keys && keys.length) {
    const res = await env.DB.prepare(`SELECT key, value FROM settings WHERE key IN (${keys.map(() => "?").join(",")})`).bind(...keys).all();
    rows = res.results ?? [];
  } else {
    const res = await env.DB.prepare("SELECT key, value FROM settings").all();
    rows = res.results ?? [];
  }
  for (const r of rows) out[r.key] = r.value;
  return out;
}
__name(getSettings, "getSettings");
async function setSettings(env, entries) {
  const stmts = Object.entries(entries).map(
    ([k, v]) => env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v)
  );
  if (stmts.length) await env.DB.batch(stmts);
}
__name(setSettings, "setSettings");
var SECTION_KEYS = ["hero", "categories", "topselling", "catsections", "justforyou", "testimonials"];
function parseSections(raw) {
  const parsed = safeJson(raw, {});
  const out = {};
  for (const k of SECTION_KEYS) out[k] = !(parsed[k] === false || parsed[k] === "0" || parsed[k] === 0);
  return out;
}
__name(parseSections, "parseSections");
function publicSettings(all) {
  const theme = safeJson(all.theme, {});
  const sections = parseSections(all.sections);
  return {
    shopName: all.shop_name || "My Shop",
    tagline: all.shop_tagline || "",
    whatsapp: all.whatsapp || "",
    messenger: all.messenger || "",
    phoneDisplay: all.phone_display || "",
    email: all.email || "",
    address: all.address || "",
    bkashNo: all.bkash_no || "",
    nagadNo: all.nagad_no || "",
    bkashGateway: all.bkash_pay_mode === "gateway" && !!(all.bkash_username && all.bkash_password && all.bkash_app_key && all.bkash_app_secret),
    payMethods: { cod: all.pay_cod !== "0", bkash: all.pay_bkash !== "0", nagad: all.pay_nagad !== "0" },
    nagadGateway: all.nagad_pay_mode === "gateway" && !!(all.nagad_merchant_id && all.nagad_private_key && all.nagad_public_key),
    deliveryInside: Number(all.delivery_inside || 60),
    deliveryOutside: Number(all.delivery_outside || 120),
    freeDeliveryAbove: Number(all.free_delivery_above || 0),
    announcement: all.announcement || "",
    heroTitle: all.hero_title || "",
    heroHeadline: all.hero_headline || "",
    heroCtaText: all.hero_cta_text || "",
    heroCtaLink: all.hero_cta_link || "",
    heroSub: all.hero_sub || "",
    heroImage: all.hero_image || "",
    heroImage2: all.hero_image_2 || "",
    popupEnabled: all.popup_enabled === "1",
    popupImage: all.popup_image || "",
    popupTitle: all.popup_title || "",
    popupSub: all.popup_sub || "",
    popupLink: all.popup_link || "",
    heroTag: all.hero_tag || "",
    statsList: all.stats_list || "",
    offerTitle: all.offer_title || "",
    offerSub: all.offer_sub || "",
    offerImage: all.offer_image || "",
    whyTitle: all.why_title || "",
    facebookUrl: all.facebook_url || "",
    instagramUrl: all.instagram_url || "",
    youtubeUrl: all.youtube_url || "",
    footerQuickTitle: all.footer_quick_title || "Quick Links",
    footerImpTitle: all.footer_imp_title || "Important Links",
    showCategories: sections.categories,
    showOffer: sections.hero,
    showReviews: sections.testimonials,
    showFaq: all.show_faq !== "0",
    secTitleCategories: all.sec_title_categories || "Featured Categories",
    secTitleTopselling: all.sec_title_topselling || "Top Selling Products",
    secTitleJustforyou: all.sec_title_justforyou || "Just For You",
    sections,
    theme,
    hasCustomFont: !!all.font_mime,
    hasLogo: !!all.logo_mime,
    licensed: !!all.license_key && !!all.license_signature
  };
}
__name(publicSettings, "publicSettings");
function safeJson(v, fallback) {
  if (!v) return fallback;
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
}
__name(safeJson, "safeJson");

// lib/bkash.ts
var BASES = {
  sandbox: "https://tokenized.sandbox.bka.sh/v1.2.0-beta",
  live: "https://tokenized.pay.bka.sh/v1.2.0-beta"
};
function bkashCfgFrom(values) {
  const username = (values.bkash_username || "").trim();
  const password = values.bkash_password || "";
  const appKey = (values.bkash_app_key || "").trim();
  const appSecret = values.bkash_app_secret || "";
  if (!username || !password || !appKey || !appSecret) return null;
  const base = (values.bkash_base_override || "").trim() || BASES[values.bkash_env === "live" ? "live" : "sandbox"];
  return { base, username, password, appKey, appSecret };
}
__name(bkashCfgFrom, "bkashCfgFrom");
async function bkashConfig(env) {
  const s = await getSettings(env);
  if (s.bkash_pay_mode !== "gateway") return null;
  return bkashCfgFrom(s);
}
__name(bkashConfig, "bkashConfig");
async function call(cfg, path, headers, body) {
  const r = await fetch(cfg.base + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(d.statusMessage || d.errorMessage || "bKash request failed (" + r.status + ").");
  }
  return d;
}
__name(call, "call");
async function bkashRequestToken(cfg) {
  const d = await call(
    cfg,
    "/tokenized/checkout/token/grant",
    { username: cfg.username, password: cfg.password },
    { app_key: cfg.appKey, app_secret: cfg.appSecret }
  );
  if (!d.id_token) throw new Error(d.statusMessage || "bKash did not return a token \u2014 check the credentials.");
  return { token: d.id_token, expiresIn: Math.min(Number(d.expires_in || 3600), 3600) };
}
__name(bkashRequestToken, "bkashRequestToken");
async function bkashToken(env, cfg) {
  const s = await getSettings(env, ["bkash_token", "bkash_token_exp"]);
  if (s.bkash_token && Number(s.bkash_token_exp || 0) > Date.now() + 6e4) return s.bkash_token;
  const t = await bkashRequestToken(cfg);
  await setSettings(env, {
    bkash_token: t.token,
    bkash_token_exp: String(Date.now() + (t.expiresIn - 300) * 1e3)
  });
  return t.token;
}
__name(bkashToken, "bkashToken");
async function bkashCreatePayment(env, cfg, opts) {
  const token = await bkashToken(env, cfg);
  const d = await call(
    cfg,
    "/tokenized/checkout/create",
    { authorization: token, "x-app-key": cfg.appKey },
    {
      mode: "0011",
      payerReference: opts.payerReference,
      callbackURL: opts.callbackURL,
      amount: String(opts.amount),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber: opts.invoice
    }
  );
  if (!d.bkashURL || !d.paymentID) throw new Error(d.statusMessage || "bKash could not start the payment.");
  return { paymentID: d.paymentID, bkashURL: d.bkashURL };
}
__name(bkashCreatePayment, "bkashCreatePayment");
async function bkashExecutePayment(env, cfg, paymentID) {
  const token = await bkashToken(env, cfg);
  return call(
    cfg,
    "/tokenized/checkout/execute",
    { authorization: token, "x-app-key": cfg.appKey },
    { paymentID }
  );
}
__name(bkashExecutePayment, "bkashExecutePayment");
async function bkashQueryPayment(env, cfg, paymentID) {
  const token = await bkashToken(env, cfg);
  return call(
    cfg,
    "/tokenized/checkout/payment/status",
    { authorization: token, "x-app-key": cfg.appKey },
    { paymentID }
  );
}
__name(bkashQueryPayment, "bkashQueryPayment");

// api/payments/bkash/callback.ts
var onRequestGet = /* @__PURE__ */ __name(async ({ request, env }) => {
  const url = new URL(request.url);
  const paymentID = url.searchParams.get("paymentID") || "";
  const status = (url.searchParams.get("status") || "").toLowerCase();
  const back = /* @__PURE__ */ __name((orderNo, s) => Response.redirect(url.origin + "/payment-result?o=" + encodeURIComponent(orderNo) + "&s=" + s, 302), "back");
  if (!paymentID) return back("", "failed");
  const order = await env.DB.prepare("SELECT id, order_no, total, payment_status FROM orders WHERE payment_id = ?").bind(paymentID).first();
  if (!order) return back("", "failed");
  if (order.payment_status === "Paid") return back(order.order_no, "success");
  if (status !== "success") return back(order.order_no, status === "cancel" || status === "cancelled" ? "cancelled" : "failed");
  const cfg = await bkashConfig(env);
  if (!cfg) return back(order.order_no, "failed");
  try {
    let d = await bkashExecutePayment(env, cfg, paymentID);
    if (d.transactionStatus !== "Completed") {
      d = await bkashQueryPayment(env, cfg, paymentID);
    }
    const amountOk = Math.round(Number(d.amount || 0)) === Math.round(order.total);
    if (d.transactionStatus === "Completed" && d.trxID && amountOk) {
      await env.DB.prepare("UPDATE orders SET payment_status = 'Paid', trx_id = ? WHERE id = ?").bind(d.trxID, order.id).run();
      return back(order.order_no, "success");
    }
    return back(order.order_no, "failed");
  } catch {
    return back(order.order_no, "failed");
  }
}, "onRequestGet");

// api/payments/bkash/create.ts
var onRequestPost2 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const orderNo = String(body?.orderNo || "").trim();
  if (!orderNo) return err(400, "bad_request", "Order number is required.");
  const cfg = await bkashConfig(env);
  if (!cfg) return err(400, "gateway_off", "Online bKash payment is not available right now.");
  const order = await env.DB.prepare("SELECT id, order_no, phone, total, payment_status FROM orders WHERE order_no = ?").bind(orderNo).first();
  if (!order) return err(404, "not_found", "Order not found.");
  if (order.payment_status === "Paid") return err(400, "already_paid", "This order is already paid.");
  try {
    const origin = new URL(request.url).origin;
    const p = await bkashCreatePayment(env, cfg, {
      amount: order.total,
      invoice: order.order_no,
      payerReference: order.phone,
      callbackURL: origin + "/api/payments/bkash/callback"
    });
    await env.DB.prepare("UPDATE orders SET payment_id = ?, payment_status = 'Pending' WHERE id = ?").bind(p.paymentID, order.id).run();
    return json({ ok: true, bkashURL: p.bkashURL });
  } catch (e) {
    return err(502, "bkash_error", e instanceof Error ? e.message : "bKash could not start the payment.");
  }
}, "onRequestPost");

// lib/nagad.ts
function b64ToBytes(b64) {
  const bin = atob(b64.replace(/[^A-Za-z0-9+/=]/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
__name(b64ToBytes, "b64ToBytes");
function bytesToB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
__name(bytesToB64, "bytesToB64");
function bytesToBig(bytes) {
  let v = 0n;
  for (const b of bytes) v = v << 8n | BigInt(b);
  return v;
}
__name(bytesToBig, "bytesToBig");
function bigToBytes(v, k) {
  const out = new Uint8Array(k);
  let x = v;
  for (let i = k - 1; i >= 0 && x > 0n; i--) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}
__name(bigToBytes, "bigToBytes");
function modexp(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = result * b % mod;
    e >>= 1n;
    b = b * b % mod;
  }
  return result;
}
__name(modexp, "modexp");
function readTlv(buf, off) {
  const tag = buf[off];
  let len = buf[off + 1];
  let headerLen = 2;
  if (len & 128) {
    const n = len & 127;
    len = 0;
    for (let i = 0; i < n; i++) len = len << 8 | buf[off + 2 + i];
    headerLen = 2 + n;
  }
  return { tag, start: off, headerLen, len, end: off + headerLen + len };
}
__name(readTlv, "readTlv");
function children(buf, seq) {
  const out = [];
  let off = seq.start + seq.headerLen;
  while (off < seq.end) {
    const t = readTlv(buf, off);
    out.push(t);
    off = t.end;
  }
  return out;
}
__name(children, "children");
function intVal(buf, t) {
  return bytesToBig(buf.subarray(t.start + t.headerLen, t.end));
}
__name(intVal, "intVal");
function keyBytes(input) {
  const cleaned = String(input || "").replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "");
  return b64ToBytes(cleaned);
}
__name(keyBytes, "keyBytes");
function parseRsaPublic(input) {
  const der = keyBytes(input);
  const top = readTlv(der, 0);
  if (top.tag !== 48) throw new Error("Invalid public key format.");
  const parts = children(der, top);
  if (parts.length === 2 && parts[0].tag === 48 && parts[1].tag === 3) {
    const bitStr = parts[1];
    const inner = readTlv(der, bitStr.start + bitStr.headerLen + 1);
    const ints = children(der, inner);
    const n = intVal(der, ints[0]);
    return { n, e: intVal(der, ints[1]), k: Math.ceil(n.toString(2).length / 8) };
  }
  if (parts.length === 2 && parts[0].tag === 2) {
    const n = intVal(der, parts[0]);
    return { n, e: intVal(der, parts[1]), k: Math.ceil(n.toString(2).length / 8) };
  }
  throw new Error("Could not read the RSA public key \u2014 paste the full key (PEM or Base64).");
}
__name(parseRsaPublic, "parseRsaPublic");
function parseRsaPrivate(input) {
  const der = keyBytes(input);
  const top = readTlv(der, 0);
  if (top.tag !== 48) throw new Error("Invalid private key format.");
  const parts = children(der, top);
  if (parts.length >= 3 && parts[1].tag === 48 && parts[2].tag === 4) {
    const oct = parts[2];
    const innerDer = der.subarray(oct.start + oct.headerLen, oct.end);
    const inner = readTlv(innerDer, 0);
    const ints = children(innerDer, inner);
    const n = intVal(innerDer, ints[1]);
    return { n, d: intVal(innerDer, ints[3]), k: Math.ceil(n.toString(2).length / 8) };
  }
  if (parts.length >= 4 && parts[1].tag === 2) {
    const n = intVal(der, parts[1]);
    return { n, d: intVal(der, parts[3]), k: Math.ceil(n.toString(2).length / 8) };
  }
  throw new Error("Could not read the RSA private key \u2014 paste the full key (PEM or Base64).");
}
__name(parseRsaPrivate, "parseRsaPrivate");
function padType2(msg, k) {
  if (msg.length > k - 11) throw new Error("Data too long for the RSA key size.");
  const out = new Uint8Array(k);
  out[0] = 0;
  out[1] = 2;
  const psLen = k - msg.length - 3;
  const rnd = new Uint8Array(psLen);
  crypto.getRandomValues(rnd);
  for (let i = 0; i < psLen; i++) out[2 + i] = rnd[i] === 0 ? 90 : rnd[i];
  out[2 + psLen] = 0;
  out.set(msg, 3 + psLen);
  return out;
}
__name(padType2, "padType2");
function padType1(digestInfo, k) {
  const out = new Uint8Array(k);
  out[0] = 0;
  out[1] = 1;
  const psLen = k - digestInfo.length - 3;
  for (let i = 0; i < psLen; i++) out[2 + i] = 255;
  out[2 + psLen] = 0;
  out.set(digestInfo, 3 + psLen);
  return out;
}
__name(padType1, "padType1");
function rsaEncrypt(pub3, msg) {
  const block = padType2(msg, pub3.k);
  return bytesToB64(bigToBytes(modexp(bytesToBig(block), pub3.e, pub3.n), pub3.k));
}
__name(rsaEncrypt, "rsaEncrypt");
function rsaDecrypt(priv, b64) {
  const ct = b64ToBytes(b64);
  const block = bigToBytes(modexp(bytesToBig(ct), priv.d, priv.n), priv.k);
  if (block[0] !== 0 || block[1] !== 2) throw new Error("Decryption failed \u2014 the keys do not match.");
  let i = 2;
  while (i < block.length && block[i] !== 0) i++;
  if (i >= block.length) throw new Error("Decryption failed \u2014 bad padding.");
  return block.subarray(i + 1);
}
__name(rsaDecrypt, "rsaDecrypt");
var SHA1_DIGEST_INFO = new Uint8Array([48, 33, 48, 9, 6, 5, 43, 14, 3, 2, 26, 5, 0, 4, 20]);
async function sha1(data) {
  return new Uint8Array(await crypto.subtle.digest("SHA-1", data));
}
__name(sha1, "sha1");
async function rsaSignSha1(priv, msg) {
  const digest = await sha1(msg);
  const t = new Uint8Array(SHA1_DIGEST_INFO.length + digest.length);
  t.set(SHA1_DIGEST_INFO);
  t.set(digest, SHA1_DIGEST_INFO.length);
  const block = padType1(t, priv.k);
  return bytesToB64(bigToBytes(modexp(bytesToBig(block), priv.d, priv.n), priv.k));
}
__name(rsaSignSha1, "rsaSignSha1");
async function rsaVerifySha1(pub3, msg, sigB64) {
  try {
    const sig = b64ToBytes(sigB64);
    const block = bigToBytes(modexp(bytesToBig(sig), pub3.e, pub3.n), pub3.k);
    const digest = await sha1(msg);
    const t = new Uint8Array(SHA1_DIGEST_INFO.length + digest.length);
    t.set(SHA1_DIGEST_INFO);
    t.set(digest, SHA1_DIGEST_INFO.length);
    const expected = padType1(t, pub3.k);
    if (block.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < block.length; i++) diff |= block[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}
__name(rsaVerifySha1, "rsaVerifySha1");
var BASES2 = {
  sandbox: "http://sandbox.mynagad.com:10080",
  live: "https://api.mynagad.com"
};
var CTX = "/remote-payment-gateway-1.0";
function nagadCfgFrom(v) {
  if ((v.nagad_pay_mode || "manual") !== "gateway") return null;
  if (!v.nagad_merchant_id || !v.nagad_private_key || !v.nagad_public_key) return null;
  try {
    return {
      merchantId: v.nagad_merchant_id.trim(),
      accountNumber: (v.nagad_merchant_number || "").trim(),
      privateKey: parseRsaPrivate(v.nagad_private_key),
      nagadPublicKey: parseRsaPublic(v.nagad_public_key),
      base: v.nagad_base_override || BASES2[v.nagad_env === "live" ? "live" : "sandbox"]
    };
  } catch {
    return null;
  }
}
__name(nagadCfgFrom, "nagadCfgFrom");
async function nagadConfig(env) {
  const s = await getSettings(env);
  if (s.nagad_pay_mode !== "gateway") return null;
  return nagadCfgFrom(s);
}
__name(nagadConfig, "nagadConfig");
function dateTimeStr(d = /* @__PURE__ */ new Date()) {
  const p = /* @__PURE__ */ __name((n) => String(n).padStart(2, "0"), "p");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
__name(dateTimeStr, "dateTimeStr");
function challengeStr() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
__name(challengeStr, "challengeStr");
function kmHeaders(ip) {
  return {
    "content-type": "application/json",
    accept: "application/json",
    "X-KM-Api-Version": "v-0.2.0",
    "X-KM-Client-Type": "PC_WEB",
    "X-KM-IP-V4": ip || "127.0.0.1"
  };
}
__name(kmHeaders, "kmHeaders");
async function fetchJson(url, init) {
  const res = await fetch(url, init);
  const text = await res.text();
  try {
    return { status: res.status, data: JSON.parse(text) };
  } catch {
    return { status: res.status, data: { message: text.slice(0, 200) } };
  }
}
__name(fetchJson, "fetchJson");
function nagadErr(data, fallback) {
  if (typeof data.message === "string" && data.message) return data.message;
  if (typeof data.reason === "string" && data.reason) return `Nagad error ${data.reason}`;
  return fallback;
}
__name(nagadErr, "nagadErr");
var enc = /* @__PURE__ */ __name((s) => new TextEncoder().encode(s), "enc");
var dec = /* @__PURE__ */ __name((b) => new TextDecoder().decode(b), "dec");
async function nagadInitialize(cfg, orderId, ip) {
  const dateTime = dateTimeStr();
  const challenge = challengeStr();
  const plain = JSON.stringify({ merchantId: cfg.merchantId, dateTime, orderId, challenge });
  const body = {
    accountNumber: cfg.accountNumber,
    dateTime,
    sensitiveData: rsaEncrypt(cfg.nagadPublicKey, enc(plain)),
    signature: await rsaSignSha1(cfg.privateKey, enc(plain))
  };
  const { status, data } = await fetchJson(
    `${cfg.base}${CTX}/api/dfs/check-out/initialize/${encodeURIComponent(cfg.merchantId)}/${encodeURIComponent(orderId)}?locale=en`,
    { method: "POST", headers: kmHeaders(ip), body: JSON.stringify(body) }
  );
  if (status !== 200 || typeof data.sensitiveData !== "string") {
    throw new Error("Nagad initialize failed: " + nagadErr(data, `HTTP ${status}`));
  }
  const plainRes = dec(rsaDecrypt(cfg.privateKey, String(data.sensitiveData)));
  if (typeof data.signature === "string") {
    const okSig = await rsaVerifySha1(cfg.nagadPublicKey, enc(plainRes), String(data.signature));
    if (!okSig) throw new Error("Nagad initialize failed: response signature did not verify.");
  }
  const parsed = JSON.parse(plainRes);
  if (!parsed.paymentReferenceId) throw new Error("Nagad initialize failed: no payment reference returned.");
  return { paymentReferenceId: parsed.paymentReferenceId, challenge: parsed.challenge || challenge };
}
__name(nagadInitialize, "nagadInitialize");
async function nagadComplete(cfg, init, orderId, amount, callbackURL, ip) {
  const plain = JSON.stringify({ merchantId: cfg.merchantId, orderId, currencyCode: "050", amount, challenge: init.challenge });
  const body = {
    sensitiveData: rsaEncrypt(cfg.nagadPublicKey, enc(plain)),
    signature: await rsaSignSha1(cfg.privateKey, enc(plain)),
    merchantCallbackURL: callbackURL,
    additionalMerchantInfo: {}
  };
  const { status, data } = await fetchJson(
    `${cfg.base}${CTX}/api/dfs/check-out/complete/${encodeURIComponent(init.paymentReferenceId)}`,
    { method: "POST", headers: kmHeaders(ip), body: JSON.stringify(body) }
  );
  let payload = data;
  if (typeof data.sensitiveData === "string") {
    payload = JSON.parse(dec(rsaDecrypt(cfg.privateKey, String(data.sensitiveData))));
  }
  const url = payload.callBackUrl;
  if (status !== 200 || typeof url !== "string" || !url) {
    throw new Error("Nagad checkout failed: " + nagadErr(payload, `HTTP ${status}`));
  }
  return url;
}
__name(nagadComplete, "nagadComplete");
async function nagadVerify(cfg, paymentRefId, ip) {
  const { status, data } = await fetchJson(
    `${cfg.base}${CTX}/api/dfs/verify/payment/${encodeURIComponent(paymentRefId)}`,
    { method: "GET", headers: kmHeaders(ip) }
  );
  if (status !== 200) throw new Error("Nagad verify failed: " + nagadErr(data, `HTTP ${status}`));
  return {
    status: String(data.status || ""),
    amount: Number(data.amount || 0),
    issuerRef: String(data.issuerPaymentRefNo || ""),
    orderId: String(data.orderId || "")
  };
}
__name(nagadVerify, "nagadVerify");

// api/payments/nagad/callback.ts
var onRequestGet2 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const url = new URL(request.url);
  const refId = url.searchParams.get("payment_ref_id") || "";
  const statusParam = (url.searchParams.get("status") || "").toLowerCase();
  const back = /* @__PURE__ */ __name((orderNo, s) => Response.redirect(url.origin + "/payment-result?o=" + encodeURIComponent(orderNo) + "&s=" + s, 302), "back");
  if (!refId) return back("", "failed");
  const order = await env.DB.prepare("SELECT id, order_no, total, payment_status FROM orders WHERE payment_id = ?").bind(refId).first();
  if (!order) return back("", "failed");
  if (order.payment_status === "Paid") return back(order.order_no, "success");
  const cfg = await nagadConfig(env);
  if (!cfg) return back(order.order_no, "failed");
  try {
    const ip = request.headers.get("CF-Connecting-IP") || "";
    const v = await nagadVerify(cfg, refId, ip);
    const amountOk = Math.round(v.amount) === Math.round(order.total);
    if (v.status === "Success" && amountOk) {
      await env.DB.prepare("UPDATE orders SET payment_status = 'Paid', trx_id = ? WHERE id = ?").bind(v.issuerRef || refId, order.id).run();
      return back(order.order_no, "success");
    }
    return back(order.order_no, statusParam.includes("cancel") ? "cancelled" : "failed");
  } catch {
    return back(order.order_no, "failed");
  }
}, "onRequestGet");

// api/payments/nagad/create.ts
var onRequestPost3 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const orderNo = String(body?.orderNo || "").trim();
  if (!orderNo) return err(400, "bad_request", "Order number is required.");
  const cfg = await nagadConfig(env);
  if (!cfg) return err(400, "gateway_off", "Online Nagad payment is not available right now.");
  const order = await env.DB.prepare("SELECT id, order_no, phone, total, payment_status FROM orders WHERE order_no = ?").bind(orderNo).first();
  if (!order) return err(404, "not_found", "Order not found.");
  if (order.payment_status === "Paid") return err(400, "already_paid", "This order is already paid.");
  try {
    const origin = new URL(request.url).origin;
    const ip = request.headers.get("CF-Connecting-IP") || "";
    const init = await nagadInitialize(cfg, order.order_no, ip);
    const redirectURL = await nagadComplete(cfg, init, order.order_no, order.total, origin + "/api/payments/nagad/callback", ip);
    await env.DB.prepare("UPDATE orders SET payment_id = ?, payment_status = 'Pending' WHERE id = ?").bind(init.paymentReferenceId, order.id).run();
    return json({ ok: true, nagadURL: redirectURL });
  } catch (e) {
    return err(502, "nagad_error", e instanceof Error ? e.message : "Nagad could not start the payment.");
  }
}, "onRequestPost");

// api/admin/categories/[id].ts
var onRequestPut = /* @__PURE__ */ __name(async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare("SELECT * FROM categories WHERE id = ?").bind(id).first();
  if (!existing) return err(404, "not_found", "Category not found.");
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const name = String(body.name ?? existing.name).trim();
  if (name.length < 2) return err(400, "invalid", "Please enter the category name.");
  let parent = existing.parent || "";
  if (body.parent !== void 0) {
    parent = String(body.parent ?? "").trim();
    if (parent) {
      if (parent === id) return err(400, "invalid", "A category cannot be its own parent.");
      const prow = await env.DB.prepare("SELECT parent FROM categories WHERE id = ?").bind(parent).first();
      if (!prow) return err(400, "invalid", "Parent category not found.");
      if (prow.parent) return err(400, "invalid", "Parent must be a main (top-level) category.");
      const kids = await env.DB.prepare("SELECT COUNT(*) AS n FROM categories WHERE parent = ?").bind(id).first();
      if (kids && kids.n > 0) return err(400, "invalid", "This category has subcategories \u2014 move them first.");
    }
  }
  await env.DB.prepare("UPDATE categories SET name = ?, image = ?, sort_order = ?, active = ?, parent = ?, seo_title = ?, seo_desc = ? WHERE id = ?").bind(
    name,
    body.image === void 0 ? existing.image : String(body.image).slice(0, 1e3),
    body.order === void 0 ? existing.sort_order : Math.floor(Number(body.order)),
    body.active === void 0 ? existing.active : body.active ? 1 : 0,
    parent,
    body.seoTitle === void 0 ? existing.seo_title || "" : String(body.seoTitle).slice(0, 200),
    body.seoDesc === void 0 ? existing.seo_desc || "" : String(body.seoDesc).slice(0, 400),
    id
  ).run();
  return json({ ok: true });
}, "onRequestPut");
var onRequestDelete2 = /* @__PURE__ */ __name(async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(id).first();
  if (!existing) return err(404, "not_found", "Category not found.");
  await env.DB.prepare("UPDATE categories SET parent = '' WHERE parent = ?").bind(id).run();
  await env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  return json({ ok: true });
}, "onRequestDelete");

// lib/coupon.ts
async function findCoupon(env, rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT code, type, value, expires_on FROM coupons WHERE code = ? AND active = 1"
    ).bind(code).first();
    if (row) {
      if (row.expires_on && row.expires_on < (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) return null;
      const value = Math.max(0, Number(row.value || 0));
      if (!value) return null;
      return { code: row.code, type: row.type === "fixed" ? "fixed" : "percent", value: row.type === "fixed" ? value : Math.min(90, value) };
    }
  } catch {
  }
  const s = await getSettings(env, ["coupon_code", "coupon_percent"]);
  const validCode = String(s.coupon_code || "").trim().toUpperCase();
  const pct = Math.max(0, Math.min(90, Number(s.coupon_percent || 0)));
  if (validCode && pct && code === validCode) return { code: validCode, type: "percent", value: pct };
  return null;
}
__name(findCoupon, "findCoupon");
function couponDiscount(c, subtotal) {
  if (c.type === "fixed") return Math.min(c.value, subtotal);
  return Math.round(subtotal * c.value / 100);
}
__name(couponDiscount, "couponDiscount");

// lib/capi.ts
async function sha256Hex2(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256Hex2, "sha256Hex");
async function sendMetaPurchase(env, s, p) {
  try {
    if (s.trk_meta_capi_on !== "1") return;
    const pixelId = String(s.trk_meta_pixel_id || "").trim();
    const token = String(s.trk_meta_token || "").trim();
    if (!pixelId || !token) return;
    const userData = {};
    if (p.phone) userData.ph = [await sha256Hex2(p.phone.replace(/\D/g, ""))];
    const nameParts = p.name.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (nameParts[0]) userData.fn = [await sha256Hex2(nameParts[0])];
    if (nameParts.length > 1) userData.ln = [await sha256Hex2(nameParts[nameParts.length - 1])];
    if (p.ip) userData.client_ip_address = p.ip;
    if (p.userAgent) userData.client_user_agent = p.userAgent;
    if (p.fbp) userData.fbp = p.fbp;
    if (p.fbc) userData.fbc = p.fbc;
    const payload = {
      data: [
        {
          event_name: "Purchase",
          event_time: Math.floor(Date.now() / 1e3),
          event_id: "purchase_" + p.orderNo,
          event_source_url: p.sourceUrl,
          action_source: "website",
          user_data: userData,
          custom_data: {
            value: p.total,
            currency: "BDT",
            content_ids: p.itemIds,
            content_type: "product",
            order_id: p.orderNo
          }
        }
      ],
      access_token: token
    };
    const testCode = String(s.trk_meta_test_code || "").trim();
    if (testCode) payload.test_event_code = testCode;
    await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch {
  }
}
__name(sendMetaPurchase, "sendMetaPurchase");

// api/orders.ts
var ORDER_STATUSES = ["New", "Confirmed", "Delivered", "Cancelled"];
var onRequestPost4 = /* @__PURE__ */ __name(async (ctx) => {
  const { request, env } = ctx;
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const name = String(body.name ?? "").trim();
  const phone = normalizePhone(body.phone);
  const address = String(body.address ?? "").trim();
  const zone = body.zone === "outside" ? "outside" : "inside";
  const method = ["cod", "bkash", "nagad"].includes(String(body.paymentMethod)) ? String(body.paymentMethod) : "cod";
  {
    const pm = await getSettings(env, ["pay_cod", "pay_bkash", "pay_nagad"]);
    const enabled = method === "cod" && pm.pay_cod !== "0" || method === "bkash" && pm.pay_bkash !== "0" || method === "nagad" && pm.pay_nagad !== "0";
    if (!enabled) return err(400, "method_off", "This payment method is not available right now.");
  }
  if (!name) return err(400, "invalid", "Please enter your name.");
  if (!isValidBdPhone(phone)) return err(400, "invalid_phone", "Please enter a valid mobile number (01XXXXXXXXX).");
  if (address.length < 8) return err(400, "invalid", "Please enter your full address.");
  if (method !== "cod") {
    const viaGateway = method === "bkash" && !!await bkashConfig(env) || method === "nagad" && !!await nagadConfig(env);
    if (!viaGateway) {
      const sender = normalizePhone(body.senderNo);
      const trx = String(body.trxId ?? "").trim();
      if (!isValidBdPhone(sender)) return err(400, "invalid", "Enter the number you sent the money from.");
      if (trx.length < 6) return err(400, "invalid", "Enter the transaction ID (TrxID).");
    }
  }
  const itemsIn = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  if (!itemsIn.length) return err(400, "empty_cart", "Your cart is empty \u2014 add some products first.");
  const ids = [...new Set(itemsIn.map((i) => String(i.id ?? "")).filter(Boolean))];
  if (!ids.length) return err(400, "empty_cart", "Your cart is empty \u2014 add some products first.");
  const prods = await env.DB.prepare(`SELECT id, name, price, stock, active FROM products WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
  const byId = new Map((prods.results ?? []).map((p) => [p.id, p]));
  const items = [];
  let subtotal = 0;
  for (const it of itemsIn) {
    const p = byId.get(String(it.id ?? ""));
    if (!p || !p.active) return err(400, "invalid_item", "One of the cart products is unavailable \u2014 please review your cart and try again.");
    const qty = Math.max(1, Math.min(20, Math.floor(Number(it.qty) || 1)));
    items.push({
      id: p.id,
      name: p.name,
      price: p.price,
      qty,
      size: String(it.size ?? "").slice(0, 30),
      color: String(it.color ?? "").slice(0, 30)
    });
    subtotal += p.price * qty;
  }
  const s = await getSettings(env, ["delivery_inside", "delivery_outside", "free_delivery_above", "coupon_code", "coupon_percent"]);
  let discount = 0;
  const couponIn = String(body.couponCode ?? "").trim().toUpperCase();
  if (couponIn) {
    const c = await findCoupon(env, couponIn);
    if (!c) return err(400, "invalid_coupon", "This coupon code is not valid.");
    discount = couponDiscount(c, subtotal);
  }
  const freeAbove = Number(s.free_delivery_above || 0);
  let delivery = zone === "inside" ? Number(s.delivery_inside || 60) : Number(s.delivery_outside || 120);
  if (freeAbove > 0 && subtotal - discount >= freeAbove) delivery = 0;
  const total = subtotal - discount + delivery;
  const orderNo = randomOrderNo();
  await env.DB.prepare(
    `INSERT INTO orders (order_no, name, phone, address, note, zone, items, subtotal, discount, delivery, total, payment_method, sender_no, trx_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`
  ).bind(
    orderNo,
    name,
    phone,
    address,
    String(body.note ?? "").slice(0, 300),
    zone,
    JSON.stringify(items),
    subtotal,
    discount,
    delivery,
    total,
    method,
    method === "cod" ? "" : normalizePhone(body.senderNo),
    method === "cod" ? "" : String(body.trxId ?? "").trim().toUpperCase()
  ).run();
  try {
    const ts = await getSettings(env, ["trk_meta_capi_on", "trk_meta_pixel_id", "trk_meta_token", "trk_meta_test_code"]);
    if (ts.trk_meta_capi_on === "1") {
      const origin = new URL(request.url).origin;
      ctx.waitUntil(
        sendMetaPurchase(env, ts, {
          orderNo,
          total,
          itemIds: items.map((i) => String(i.id ?? "")).filter(Boolean),
          name,
          phone,
          ip: request.headers.get("cf-connecting-ip") || "",
          userAgent: request.headers.get("user-agent") || "",
          sourceUrl: origin + "/checkout",
          fbp: String(body.fbp ?? "").slice(0, 100) || void 0,
          fbc: String(body.fbc ?? "").slice(0, 200) || void 0
        })
      );
    }
  } catch {
  }
  return json({ ok: true, orderNo, subtotal, discount, delivery, total });
}, "onRequestPost");

// api/admin/orders/[id].ts
var onRequestPost5 = /* @__PURE__ */ __name(async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const id = Math.floor(Number(params.id));
  if (!id) return err(404, "not_found", "Order not found.");
  const body = await readJson(request);
  const status = String(body?.status ?? "");
  if (!ORDER_STATUSES.includes(status)) return err(400, "invalid_status", "Invalid status.");
  const existing = await env.DB.prepare("SELECT id FROM orders WHERE id = ?").bind(id).first();
  if (!existing) return err(404, "not_found", "Order not found.");
  await env.DB.prepare("UPDATE orders SET status = ? WHERE id = ?").bind(status, id).run();
  return json({ ok: true, status });
}, "onRequestPost");

// api/products.ts
function pubProduct(p) {
  return {
    id: p.id,
    name: p.name,
    categoryId: p.category_id,
    price: p.price,
    oldPrice: p.old_price,
    description: p.description,
    images: safeJson(p.images, []),
    video: p.video || "",
    sizes: safeJson(p.sizes, []),
    colors: safeJson(p.colors, []),
    stock: p.stock,
    featured: !!p.featured,
    seoTitle: p.seo_title || "",
    seoDesc: p.seo_desc || "",
    ratingAvg: 0,
    ratingCount: 0,
    active: !!p.active,
    order: p.sort_order
  };
}
__name(pubProduct, "pubProduct");
var onRequestGet3 = /* @__PURE__ */ __name(async ({ env }) => {
  const res = await env.DB.prepare("SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, created_at DESC").all();
  const products = (res.results ?? []).map(pubProduct);
  try {
    const agg = await env.DB.prepare(
      "SELECT product_id, COUNT(*) AS c, AVG(rating) AS a FROM product_reviews WHERE active = 1 GROUP BY product_id"
    ).all();
    const byId = new Map((agg.results ?? []).map((r) => [r.product_id, r]));
    for (const p of products) {
      const r = byId.get(p.id);
      p.ratingCount = r ? Number(r.c || 0) : 0;
      p.ratingAvg = r ? Math.round(Number(r.a || 0) * 10) / 10 : 0;
    }
  } catch {
  }
  return json({ ok: true, products });
}, "onRequestGet");

// api/admin/products.ts
function parseProductInput(body, existing) {
  const name = String(body.name ?? existing?.name ?? "").trim();
  if (name.length < 2) return { error: "Please enter the product name (at least 2 characters)." };
  const price = Math.floor(Number(body.price ?? existing?.price ?? 0));
  if (!price || price < 1) return { error: "Please enter a valid price." };
  const oldRaw = body.oldPrice === void 0 ? existing?.old_price ?? null : body.oldPrice;
  const oldPrice = oldRaw === null || oldRaw === "" ? null : Math.floor(Number(oldRaw)) || null;
  const strArr = /* @__PURE__ */ __name((v, fb) => {
    if (Array.isArray(v)) return JSON.stringify(v.map((x) => String(x).trim()).filter(Boolean).slice(0, 12));
    return fb ?? "[]";
  }, "strArr");
  return {
    values: {
      name,
      category_id: String(body.categoryId ?? existing?.category_id ?? "").slice(0, 60),
      price,
      old_price: oldPrice,
      description: String(body.description ?? existing?.description ?? "").slice(0, 4e3),
      images: strArr(body.images, existing?.images),
      sizes: strArr(body.sizes, existing?.sizes),
      colors: strArr(body.colors, existing?.colors),
      stock: Math.max(0, Math.floor(Number(body.stock ?? existing?.stock ?? 99))),
      featured: body.featured === void 0 ? existing?.featured ?? 0 : body.featured ? 1 : 0,
      active: body.active === void 0 ? existing?.active ?? 1 : body.active ? 1 : 0,
      sort_order: Math.floor(Number(body.order ?? existing?.sort_order ?? 0)),
      seo_title: String(body.seoTitle ?? existing?.seo_title ?? "").slice(0, 200),
      seo_desc: String(body.seoDesc ?? existing?.seo_desc ?? "").slice(0, 400)
    }
  };
}
__name(parseProductInput, "parseProductInput");
var onRequestGet4 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const res = await env.DB.prepare("SELECT * FROM products ORDER BY sort_order ASC, created_at DESC").all();
  return json({ ok: true, products: (res.results ?? []).map(pubProduct) });
}, "onRequestGet");
var onRequestPost6 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const parsed = parseProductInput(body);
  if (!parsed.values) return err(400, "invalid_product", parsed.error || "Invalid data.");
  const v = parsed.values;
  let id = String(body.id ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!id) id = "p-" + Date.now().toString(36);
  const dup = await env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first();
  if (dup) return err(409, "duplicate", "A product with this ID already exists \u2014 use another ID.");
  await env.DB.prepare(
    "INSERT INTO products (id, name, category_id, price, old_price, description, images, sizes, colors, stock, featured, active, sort_order, seo_title, seo_desc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, v.name, v.category_id, v.price, v.old_price, v.description, v.images, v.sizes, v.colors, v.stock, v.featured, v.active, v.sort_order, v.seo_title, v.seo_desc).run();
  const row = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(id).first();
  return json({ ok: true, product: row ? pubProduct(row) : null });
}, "onRequestPost");

// api/admin/products/[id].ts
var onRequestPut2 = /* @__PURE__ */ __name(async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(id).first();
  if (!existing) return err(404, "not_found", "Product not found.");
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const parsed = parseProductInput(body, existing);
  if (!parsed.values) return err(400, "invalid_product", parsed.error || "Invalid data.");
  const v = parsed.values;
  await env.DB.prepare(
    "UPDATE products SET name = ?, category_id = ?, price = ?, old_price = ?, description = ?, images = ?, sizes = ?, colors = ?, stock = ?, featured = ?, active = ?, sort_order = ?, seo_title = ?, seo_desc = ? WHERE id = ?"
  ).bind(v.name, v.category_id, v.price, v.old_price, v.description, v.images, v.sizes, v.colors, v.stock, v.featured, v.active, v.sort_order, v.seo_title, v.seo_desc, id).run();
  const row = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(id).first();
  return json({ ok: true, product: row ? pubProduct(row) : null });
}, "onRequestPut");
var onRequestDelete3 = /* @__PURE__ */ __name(async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first();
  if (!existing) return err(404, "not_found", "Product not found.");
  await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
  return json({ ok: true });
}, "onRequestDelete");

// api/admin/accounts.ts
function monthKey(d) {
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}
__name(monthKey, "monthKey");
var onRequestGet5 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const now = /* @__PURE__ */ new Date();
  const month = /^\d{4}-\d{2}$/.test(url.searchParams.get("month") || "") ? String(url.searchParams.get("month")) : monthKey(now);
  const entries = await env.DB.prepare(
    "SELECT * FROM accounts_entries WHERE substr(entry_date, 1, 7) = ? ORDER BY entry_date DESC, id DESC"
  ).bind(month).all();
  const allEntries = await env.DB.prepare("SELECT kind, amount, category, entry_date FROM accounts_entries").all();
  const orders = await env.DB.prepare(
    "SELECT total, discount, items, created_at FROM orders WHERE status != 'Cancelled'"
  ).all();
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))));
  const series = months.map((m) => ({ month: m, orderIncome: 0, otherIncome: 0, expense: 0, net: 0 }));
  const byMonth = new Map(series.map((s) => [s.month, s]));
  for (const o of orders.results ?? []) {
    const s = byMonth.get(String(o.created_at).slice(0, 7));
    if (s) s.orderIncome += Number(o.total) || 0;
  }
  for (const e of allEntries.results ?? []) {
    const s = byMonth.get(String(e.entry_date).slice(0, 7));
    if (!s) continue;
    if (e.kind === "income") s.otherIncome += Number(e.amount) || 0;
    else s.expense += Number(e.amount) || 0;
  }
  series.forEach((s) => {
    s.net = s.orderIncome + s.otherIncome - s.expense;
  });
  const cur = byMonth.get(month) || { month, orderIncome: 0, otherIncome: 0, expense: 0, net: 0 };
  let allOrderIncome = 0;
  const prodMap = /* @__PURE__ */ new Map();
  for (const o of orders.results ?? []) {
    allOrderIncome += Number(o.total) || 0;
    try {
      const items = JSON.parse(o.items || "[]");
      for (const it of items) {
        const key = String(it.name || "");
        if (!key) continue;
        const p = prodMap.get(key) || { name: key, qty: 0, revenue: 0 };
        p.qty += Number(it.qty) || 0;
        p.revenue += (Number(it.price) || 0) * (Number(it.qty) || 0);
        prodMap.set(key, p);
      }
    } catch {
    }
  }
  let allOtherIncome = 0, allExpense = 0;
  const catMap = /* @__PURE__ */ new Map();
  for (const e of allEntries.results ?? []) {
    if (e.kind === "income") allOtherIncome += Number(e.amount) || 0;
    else {
      allExpense += Number(e.amount) || 0;
      if (String(e.entry_date).slice(0, 7) === month) catMap.set(e.category || "\u0985\u09A8\u09CD\u09AF\u09BE\u09A8\u09CD\u09AF", (catMap.get(e.category || "\u0985\u09A8\u09CD\u09AF\u09BE\u09A8\u09CD\u09AF") || 0) + (Number(e.amount) || 0));
    }
  }
  const topProducts = [...prodMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  const expenseByCategory = [...catMap.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
  return json({
    ok: true,
    month,
    entries: entries.results ?? [],
    current: cur,
    series,
    totals: { orderIncome: allOrderIncome, otherIncome: allOtherIncome, expense: allExpense, net: allOrderIncome + allOtherIncome - allExpense },
    topProducts,
    expenseByCategory
  });
}, "onRequestGet");
var onRequestPost7 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body?.op) return err(400, "bad_op", "Missing op.");
  if (body.op === "delete") {
    await env.DB.prepare("DELETE FROM accounts_entries WHERE id = ?").bind(Number(body.id) || 0).run();
    return json({ ok: true });
  }
  if (body.op === "add") {
    const kind = body.kind === "income" ? "income" : "expense";
    const title = String(body.title || "").trim().slice(0, 120);
    const amount = Math.max(0, Math.floor(Number(body.amount) || 0));
    if (!title) return err(400, "bad_title", "Write what this entry is for.");
    if (!amount) return err(400, "bad_amount", "Enter an amount.");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.entry_date || "")) ? String(body.entry_date) : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    await env.DB.prepare("INSERT INTO accounts_entries (kind, title, category, amount, entry_date, note) VALUES (?, ?, ?, ?, ?, ?)").bind(kind, title, String(body.category || "").trim().slice(0, 60), amount, date, String(body.note || "").trim().slice(0, 300)).run();
    return json({ ok: true });
  }
  return err(400, "bad_op", "Unknown op.");
}, "onRequestPost");

// api/admin/bkash-test.ts
var onRequestPost8 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request) || {};
  const saved = await getSettings(env);
  const cfg = bkashCfgFrom({
    bkash_username: String(body.username ?? saved.bkash_username ?? ""),
    bkash_password: String(body.password ?? saved.bkash_password ?? ""),
    bkash_app_key: String(body.appKey ?? saved.bkash_app_key ?? ""),
    bkash_app_secret: String(body.appSecret ?? saved.bkash_app_secret ?? ""),
    bkash_env: String(body.env ?? saved.bkash_env ?? "sandbox"),
    bkash_base_override: saved.bkash_base_override || ""
  });
  if (!cfg) return err(400, "missing_credentials", "Fill in all four credentials first (Username, Password, App Key, App Secret).");
  try {
    await bkashRequestToken(cfg);
    return json({ ok: true, message: "Connection successful \u2014 bKash accepted these credentials." });
  } catch (e) {
    return err(400, "bkash_rejected", e instanceof Error ? e.message : "bKash rejected the credentials.");
  }
}, "onRequestPost");

// api/admin/categories.ts
var pub = /* @__PURE__ */ __name((c) => ({ id: c.id, name: c.name, image: c.image, order: c.sort_order, active: !!c.active, parent: c.parent || "", seoTitle: c.seo_title || "", seoDesc: c.seo_desc || "" }), "pub");
var onRequestGet6 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const res = await env.DB.prepare("SELECT * FROM categories ORDER BY sort_order ASC, name ASC").all();
  return json({ ok: true, categories: (res.results ?? []).map(pub) });
}, "onRequestGet");
var onRequestPost9 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const name = String(body.name ?? "").trim();
  if (name.length < 2) return err(400, "invalid", "Please enter the category name.");
  let id = String(body.id ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!id) id = "cat-" + Date.now().toString(36);
  const dup = await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(id).first();
  if (dup) return err(409, "duplicate", "A category with this ID already exists.");
  const parent = String(body.parent ?? "").trim();
  if (parent) {
    if (parent === id) return err(400, "invalid", "A category cannot be its own parent.");
    const prow = await env.DB.prepare("SELECT parent FROM categories WHERE id = ?").bind(parent).first();
    if (!prow) return err(400, "invalid", "Parent category not found.");
    if (prow.parent) return err(400, "invalid", "Parent must be a main (top-level) category.");
  }
  await env.DB.prepare("INSERT INTO categories (id, name, image, sort_order, active, parent, seo_title, seo_desc) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, name, String(body.image ?? "").slice(0, 1e3), Math.floor(Number(body.order ?? 0)), body.active === false ? 0 : 1, parent, String(body.seoTitle ?? "").slice(0, 200), String(body.seoDesc ?? "").slice(0, 400)).run();
  const row = await env.DB.prepare("SELECT * FROM categories WHERE id = ?").bind(id).first();
  return json({ ok: true, category: row ? pub(row) : null });
}, "onRequestPost");

// api/admin/content.ts
var onRequestGet7 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const reviews = await env.DB.prepare("SELECT * FROM reviews ORDER BY sort_order ASC, id ASC").all();
  const faqs = await env.DB.prepare("SELECT * FROM faqs ORDER BY sort_order ASC, id ASC").all();
  const pages = await env.DB.prepare("SELECT * FROM pages").all();
  return json({ ok: true, reviews: reviews.results ?? [], faqs: faqs.results ?? [], pages: pages.results ?? [] });
}, "onRequestGet");
var onRequestPost10 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const kind = String(body.kind ?? "");
  const op = String(body.op ?? "");
  const id = Math.floor(Number(body.id ?? 0));
  if (op === "delete") {
    if (kind === "review") await env.DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run();
    else if (kind === "faq") await env.DB.prepare("DELETE FROM faqs WHERE id = ?").bind(id).run();
    else return err(400, "invalid", "This type of content cannot be deleted.");
    return json({ ok: true });
  }
  if (op !== "upsert") return err(400, "invalid", "Invalid operation.");
  if (kind === "review") {
    const name = String(body.name ?? "").trim();
    const text = String(body.text ?? "").slice(0, 600);
    if (name.length < 2) return err(400, "invalid", "Please enter the reviewer name.");
    const rating = Math.max(1, Math.min(5, Math.floor(Number(body.rating ?? 5))));
    const active = body.active === false ? 0 : 1;
    const order = Math.floor(Number(body.order ?? 0));
    if (id) {
      await env.DB.prepare("UPDATE reviews SET name = ?, text = ?, rating = ?, active = ?, sort_order = ?, role = ?, image = ? WHERE id = ?").bind(name, text, rating, active, order, String(body.role ?? "").slice(0, 80), String(body.image ?? "").slice(0, 300), id).run();
    } else {
      await env.DB.prepare("INSERT INTO reviews (name, text, rating, active, sort_order, role, image) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(name, text, rating, active, order, String(body.role ?? "").slice(0, 80), String(body.image ?? "").slice(0, 300)).run();
    }
    return json({ ok: true });
  }
  if (kind === "faq") {
    const q = String(body.q ?? "").trim();
    const a = String(body.a ?? "").slice(0, 1e3);
    if (q.length < 3) return err(400, "invalid", "Please enter the question.");
    const active = body.active === false ? 0 : 1;
    const order = Math.floor(Number(body.order ?? 0));
    if (id) {
      await env.DB.prepare("UPDATE faqs SET q = ?, a = ?, active = ?, sort_order = ? WHERE id = ?").bind(q, a, active, order, id).run();
    } else {
      await env.DB.prepare("INSERT INTO faqs (q, a, active, sort_order) VALUES (?, ?, ?, ?)").bind(q, a, active, order).run();
    }
    return json({ ok: true });
  }
  if (kind === "page") {
    const slug = String(body.slug ?? "").trim();
    if (!["about", "privacy", "refund", "delivery"].includes(slug)) return err(400, "invalid", "Invalid page.");
    const title = String(body.title ?? "").trim();
    const text = String(body.body ?? "").slice(0, 1e4);
    if (title.length < 2) return err(400, "invalid", "Please enter the page title.");
    await env.DB.prepare("INSERT INTO pages (slug, title, body) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, body = excluded.body").bind(slug, title, text).run();
    return json({ ok: true });
  }
  return err(400, "invalid", "Invalid content type.");
}, "onRequestPost");

// api/admin/coupons.ts
var onRequestGet8 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const res = await env.DB.prepare("SELECT * FROM coupons ORDER BY id DESC").all();
  return json({ ok: true, coupons: (res.results ?? []).map((c) => ({ id: c.id, code: c.code, type: c.type, value: c.value, expiresOn: c.expires_on, active: !!c.active, createdAt: c.created_at })) });
}, "onRequestGet");
var onRequestPost11 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request) || {};
  const op = String(body.op || "");
  if (op === "create") {
    const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const type = body.type === "fixed" ? "fixed" : "percent";
    const value = Math.floor(Number(body.value) || 0);
    const expiresOn = String(body.expiresOn || "").trim();
    if (code.length < 3) return err(400, "bad_code", "Coupon code needs at least 3 characters (letters, numbers, - or _).");
    if (value <= 0) return err(400, "bad_value", "Discount value must be more than 0.");
    if (type === "percent" && value > 90) return err(400, "bad_value", "Percent discount can be at most 90%.");
    if (expiresOn && !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return err(400, "bad_date", "Expiry date format is wrong.");
    const dupe = await env.DB.prepare("SELECT id FROM coupons WHERE code = ?").bind(code).first();
    if (dupe) return err(400, "dupe", "A coupon with this code already exists.");
    await env.DB.prepare("INSERT INTO coupons (code, type, value, expires_on) VALUES (?, ?, ?, ?)").bind(code, type, value, expiresOn).run();
    return json({ ok: true });
  }
  if (op === "delete") {
    await env.DB.prepare("DELETE FROM coupons WHERE id = ?").bind(Number(body.id) || 0).run();
    return json({ ok: true });
  }
  if (op === "toggle") {
    await env.DB.prepare("UPDATE coupons SET active = ? WHERE id = ?").bind(body.active ? 1 : 0, Number(body.id) || 0).run();
    return json({ ok: true });
  }
  return err(400, "bad_op", "Unknown operation.");
}, "onRequestPost");

// lib/courier.ts
var PATHAO_BASE = "https://api-hermes.pathao.com";
var STEADFAST_BASE = "https://portal.steadfast.com.bd/api/v1";
var STEADFAST_ALT = "https://portal.packzy.com/api/v1";
async function fetchJson2(url, init) {
  let res;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error("Could not reach the courier server \u2014 it may be an internet/server issue.");
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
  }
  return { status: res.status, data };
}
__name(fetchJson2, "fetchJson");
function errMsg(data, fallback) {
  const d = data;
  if (typeof d.message === "string" && d.message) return d.message;
  if (d.errors && typeof d.errors === "object") {
    const first = Object.values(d.errors)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
    if (typeof first === "string") return first;
  }
  return fallback;
}
__name(errMsg, "errMsg");
async function pathaoToken(s) {
  const payload = {
    client_id: s.pathao_client_id,
    grant_type: "password",
    username: s.pathao_username
  };
  payload["client_secret"] = s["pathao_client_secret"];
  payload["password"] = s["pathao_password"];
  const { status, data } = await fetchJson2(`${PATHAO_BASE}/aladdin/api/v1/issue-token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload)
  });
  const token = data.access_token;
  if (status !== 200 || typeof token !== "string" || !token) {
    throw new Error("Pathao login failed: " + errMsg(data, "Check the credentials and try again."));
  }
  return token;
}
__name(pathaoToken, "pathaoToken");
async function createPathaoOrder(s, o, weightKg) {
  const token = await pathaoToken(s);
  const cod = o.paymentMethod === "cod" ? Math.max(0, Math.floor(o.total)) : 0;
  const { status, data } = await fetchJson2(`${PATHAO_BASE}/aladdin/api/v1/orders`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({
      store_id: Number(s.pathao_store_id),
      merchant_order_id: o.orderNo,
      recipient_name: o.name.slice(0, 100),
      recipient_phone: o.phone.replace(/\D/g, "").slice(-11),
      recipient_address: o.address.slice(0, 220),
      delivery_type: 48,
      item_type: 2,
      item_quantity: Math.max(1, o.itemsQty),
      item_weight: Math.min(10, Math.max(0.5, weightKg || 0.5)),
      amount_to_collect: cod,
      item_description: o.itemsText.slice(0, 200)
    })
  });
  const d = data.data || {};
  if (status !== 200 && status !== 201 || typeof d.consignment_id !== "string" || !d.consignment_id) {
    throw new Error("Pathao order creation failed: " + errMsg(data, `HTTP ${status}`));
  }
  return { consignmentId: d.consignment_id, status: typeof d.order_status === "string" ? d.order_status : "" };
}
__name(createPathaoOrder, "createPathaoOrder");
async function pathaoOrderStatus(s, consignmentId) {
  const token = await pathaoToken(s);
  const { status, data } = await fetchJson2(`${PATHAO_BASE}/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`, {
    headers: { accept: "application/json", authorization: `Bearer ${token}` }
  });
  const d = data.data || {};
  if (status !== 200 || typeof d.order_status !== "string") {
    throw new Error("Could not get Pathao status: " + errMsg(data, `HTTP ${status}`));
  }
  return d.order_status;
}
__name(pathaoOrderStatus, "pathaoOrderStatus");
function sfHeaders(s) {
  return { "content-type": "application/json", "Api-Key": s.steadfast_api_key, "Secret-Key": s.steadfast_secret_key };
}
__name(sfHeaders, "sfHeaders");
async function sfFetch(path, init) {
  try {
    const r = await fetchJson2(`${STEADFAST_BASE}${path}`, init);
    if (r.status < 500) return r;
  } catch {
  }
  return fetchJson2(`${STEADFAST_ALT}${path}`, init);
}
__name(sfFetch, "sfFetch");
async function createSteadfastOrder(s, o) {
  const cod = o.paymentMethod === "cod" ? Math.max(0, Math.floor(o.total)) : 0;
  const { status, data } = await sfFetch("/create_order", {
    method: "POST",
    headers: sfHeaders(s),
    body: JSON.stringify({
      invoice: o.orderNo,
      recipient_name: o.name.slice(0, 100),
      recipient_phone: o.phone.replace(/\D/g, "").slice(-11),
      recipient_address: o.address.slice(0, 250),
      cod_amount: cod,
      note: "",
      item_description: o.itemsText.slice(0, 200)
    })
  });
  const c = data.consignment || {};
  const cid = c.consignment_id;
  if (status !== 200 || typeof cid !== "string" && typeof cid !== "number" || !cid) {
    throw new Error("Steadfast order creation failed: " + errMsg(data, `HTTP ${status}`));
  }
  return { consignmentId: String(cid), status: typeof c.status === "string" ? c.status : "" };
}
__name(createSteadfastOrder, "createSteadfastOrder");
async function steadfastOrderStatus(s, consignmentId) {
  const { status, data } = await sfFetch(`/status_by_cid/${encodeURIComponent(consignmentId)}`, {
    headers: sfHeaders(s)
  });
  const st = data.delivery_status;
  if (status !== 200 || typeof st !== "string") {
    throw new Error("Could not get Steadfast status: " + errMsg(data, `HTTP ${status}`));
  }
  return st;
}
__name(steadfastOrderStatus, "steadfastOrderStatus");
function courierCredsError(s, courier) {
  if (courier === "pathao") {
    if (!s.pathao_client_id || !s.pathao_client_secret || !s.pathao_username || !s.pathao_password || !s.pathao_store_id) {
      return "Enter all Pathao details (Client ID, Secret, Username, Password, Store ID) in Settings \u2192 Courier first.";
    }
    return null;
  }
  if (courier === "steadfast") {
    if (!s.steadfast_api_key || !s.steadfast_secret_key) {
      return "Enter the Steadfast Api-Key and Secret-Key in Settings \u2192 Courier first.";
    }
    return null;
  }
  return "Please choose a valid courier.";
}
__name(courierCredsError, "courierCredsError");
async function loadCourierSettings(env) {
  return getSettings(env, [
    "pathao_client_id",
    "pathao_client_secret",
    "pathao_username",
    "pathao_password",
    "pathao_store_id",
    "steadfast_api_key",
    "steadfast_secret_key"
  ]);
}
__name(loadCourierSettings, "loadCourierSettings");

// api/admin/courier.ts
async function loadOrder(env, id) {
  return env.DB.prepare("SELECT id, order_no, name, phone, address, items, total, payment_method, courier, consignment_id FROM orders WHERE id = ?").bind(id).first();
}
__name(loadOrder, "loadOrder");
function toCourierOrder(o) {
  const items = safeJson(o.items, []);
  return {
    orderNo: o.order_no,
    name: o.name,
    phone: o.phone,
    address: o.address,
    total: o.total,
    paymentMethod: o.payment_method,
    itemsQty: items.reduce((a, i) => a + (Number(i.qty) || 0), 0),
    itemsText: items.map((i) => `${i.name || ""} x${i.qty || 1}`).join(", ")
  };
}
__name(toCourierOrder, "toCourierOrder");
var onRequestPost12 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  let body;
  try {
    body = await request.json();
  } catch {
    return err(400, "bad_json", "Bad request.");
  }
  const id = Number(body.orderId);
  const courier = body.courier === "steadfast" ? "steadfast" : "pathao";
  if (!id) return err(400, "bad_order", "Order not found.");
  const order = await loadOrder(env, id);
  if (!order) return err(404, "not_found", "Order not found.");
  if (order.consignment_id) return err(409, "already_sent", `This order was already sent via ${order.courier === "steadfast" ? "Steadfast" : "Pathao"} (Consignment: ${order.consignment_id}).`);
  const s = await loadCourierSettings(env);
  const credErr = courierCredsError(s, courier);
  if (credErr) return err(400, "no_credentials", credErr);
  try {
    const co = toCourierOrder(order);
    const r = courier === "pathao" ? await createPathaoOrder(s, co, Number(body.weight) || 0.5) : await createSteadfastOrder(s, co);
    await env.DB.prepare("UPDATE orders SET courier = ?, consignment_id = ?, courier_status = ? WHERE id = ?").bind(courier, r.consignmentId, r.status, id).run();
    return json({ ok: true, courier, consignmentId: r.consignmentId, status: r.status });
  } catch (e) {
    return err(502, "courier_failed", e instanceof Error ? e.message : "Could not send to the courier.");
  }
}, "onRequestPost");
var onRequestGet9 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const id = Number(new URL(request.url).searchParams.get("orderId"));
  if (!id) return err(400, "bad_order", "Order not found.");
  const order = await loadOrder(env, id);
  if (!order) return err(404, "not_found", "Order not found.");
  if (!order.consignment_id) return err(400, "not_sent", "This order has not been sent to a courier yet.");
  const s = await loadCourierSettings(env);
  const credErr = courierCredsError(s, order.courier);
  if (credErr) return err(400, "no_credentials", credErr);
  try {
    const status = order.courier === "steadfast" ? await steadfastOrderStatus(s, order.consignment_id) : await pathaoOrderStatus(s, order.consignment_id);
    await env.DB.prepare("UPDATE orders SET courier_status = ? WHERE id = ?").bind(status, id).run();
    return json({ ok: true, status });
  } catch (e) {
    return err(502, "courier_failed", e instanceof Error ? e.message : "Could not get the status.");
  }
}, "onRequestGet");

// api/admin/courier-test.ts
var onRequestPost13 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request) || {};
  const provider = String(body.provider || "");
  const s = await getSettings(env);
  try {
    if (provider === "pathao") {
      const payload = {
        client_id: s.pathao_client_id || "",
        grant_type: "password",
        username: s.pathao_username || ""
      };
      payload["client_secret"] = s["pathao_client_secret"] || "";
      payload["password"] = s["pathao_password"] || "";
      if (!payload.client_id || !payload.username) return err(400, "missing", "Fill in the Pathao credentials and save first.");
      const res = await fetch("https://api-hermes.pathao.com/aladdin/api/v1/issue-token", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 200 && data.access_token) return json({ ok: true, message: "Pathao connection successful \u2014 your credentials work." });
      return err(400, "rejected", "Pathao said: " + (data.message || "credentials rejected") + " \u2014 check the saved credentials.");
    }
    if (provider === "steadfast") {
      if (!s.steadfast_api_key || !s.steadfast_secret_key) return err(400, "missing", "Fill in the Steadfast API keys and save first.");
      const headers = { "content-type": "application/json", "Api-Key": s.steadfast_api_key, "Secret-Key": s.steadfast_secret_key };
      let res = await fetch("https://portal.steadfast.com.bd/api/v1/get_balance", { headers }).catch(() => null);
      if (!res || res.status >= 500) res = await fetch("https://portal.packzy.com/api/v1/get_balance", { headers });
      const data = await res.json().catch(() => ({}));
      if (res.status === 200) return json({ ok: true, message: "Steadfast connection successful \u2014 balance \u09F3" + (data.current_balance ?? 0) + "." });
      return err(400, "rejected", "Steadfast said: " + (data.message || "unauthorized") + " \u2014 check the saved keys. Note: repeated failed tries can lock the API for a while, so fix the keys before testing again.");
    }
    return err(400, "bad_provider", "Unknown courier.");
  } catch (e) {
    return err(502, "network", "Could not reach the courier server \u2014 try again in a moment.");
  }
}, "onRequestPost");

// api/admin/customers.ts
var onRequestGet10 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const phone = (url.searchParams.get("phone") || "").trim();
  if (phone) {
    const res = await env.DB.prepare(
      "SELECT order_no, status, total, payment_method, payment_status, created_at FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 30"
    ).bind(phone).all();
    return json({ ok: true, orders: (res.results ?? []).map((o) => ({ orderNo: o.order_no, status: o.status, total: o.total, method: o.payment_method, paymentStatus: o.payment_status, createdAt: o.created_at })) });
  }
  const reg = await env.DB.prepare(
    `SELECT c.id, c.name, c.phone, c.email, c.created_at,
       COUNT(o.id) AS order_count,
       COALESCE(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total ELSE 0 END), 0) AS spent
     FROM customers c
     LEFT JOIN orders o ON o.phone = c.phone
     GROUP BY c.id
     ORDER BY c.id DESC
     LIMIT 200`
  ).all();
  const registered = (reg.results ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    createdAt: c.created_at,
    orderCount: c.order_count,
    spent: c.spent,
    guest: false
  }));
  const phones = new Set(registered.map((c) => c.phone));
  const guests = await env.DB.prepare(
    `SELECT phone, MAX(name) AS name, COUNT(*) AS order_count,
       COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS spent, MAX(created_at) AS last_order
     FROM orders GROUP BY phone ORDER BY last_order DESC LIMIT 300`
  ).all();
  const guestRows = (guests.results ?? []).filter((g) => g.phone && !phones.has(g.phone)).map((g) => ({ id: 0, name: g.name || "Guest", phone: g.phone, email: "", createdAt: g.last_order, orderCount: g.order_count, spent: g.spent, guest: true }));
  return json({ ok: true, customers: [...registered, ...guestRows] });
}, "onRequestGet");

// api/admin/font.ts
var MAX_BYTES = 200 * 1024 * 1024;
var MIME_BY_EXT = {
  woff2: "font/woff2",
  woff: "font/woff",
  ttf: "font/ttf"
};
var onRequestPost14 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  let body;
  try {
    body = await request.json();
  } catch {
    return err(400, "bad_json", "Bad request.");
  }
  if (body.op === "start") {
    const ext = String(body.ext || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const mime = MIME_BY_EXT[ext];
    if (!mime) return err(400, "bad_type", "Only .woff2, .woff or .ttf font files are allowed.");
    const size = Number(body.size) || 0;
    if (!size) return err(400, "bad_size", "Missing file size.");
    await env.DB.prepare("DELETE FROM font_chunks").run();
    return json({ ok: true, mime });
  }
  if (body.op === "chunk") {
    const data = String(body.data || "");
    if (!data || data.length > 6e4) return err(400, "bad_chunk", "Bad data.");
    const row = await env.DB.prepare("SELECT COALESCE(MAX(idx), -1) AS m FROM font_chunks").first();
    await env.DB.prepare("INSERT INTO font_chunks (idx, data) VALUES (?, ?)").bind((row?.m ?? -1) + 1, data).run();
    return json({ ok: true });
  }
  if (body.op === "finish") {
    const name = String(body.name || "Custom Font").slice(0, 80);
    const mime = String(body.mime || "");
    if (!Object.values(MIME_BY_EXT).includes(mime)) return err(400, "bad_type", "Invalid font type.");
    const row = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(data)), 0) AS len FROM font_chunks").first();
    if (!row || row.n === 0) return err(400, "no_data", "Font data not found \u2014 please upload again.");
    const approxBytes = Math.floor(row.len * 0.75);
    if (approxBytes > MAX_BYTES) {
      await env.DB.prepare("DELETE FROM font_chunks").run();
      return err(400, "too_big", "File is too large.");
    }
    await setSettings(env, { font_name: name, font_mime: mime, font_size: String(approxBytes) });
    return json({ ok: true, name });
  }
  return err(400, "bad_op", "Bad request.");
}, "onRequestPost");
var onRequestDelete4 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  await env.DB.prepare("DELETE FROM font_chunks").run();
  await setSettings(env, { font_name: "", font_mime: "", font_size: "" });
  return json({ ok: true });
}, "onRequestDelete");

// lib/license.ts
var LICENSE_API = "https://toiri.tech/api/license/activate";
async function activateLicense(key, domain) {
  let res;
  try {
    res = await fetch(LICENSE_API, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, domain })
    });
  } catch {
    return { ok: false, message: "Could not reach the license server \u2014 check the internet connection and try again." };
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
  }
  if (res.ok && data.ok && data.license) return { ok: true, license: data.license };
  return { ok: false, message: data.message || "Could not verify the license \u2014 check the key and try again." };
}
__name(activateLicense, "activateLicense");
async function verifyStoredReceipt(key, domain, signature) {
  if (!key || !domain || !signature) return false;
  const expect = await sha256Hex(`${key}:${domain}`);
  return expect === signature;
}
__name(verifyStoredReceipt, "verifyStoredReceipt");

// api/admin/license.ts
var onRequestGet11 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const s = await getSettings(env, ["license_key", "license_domain", "license_signature", "license_buyer", "license_activated_at"]);
  const valid = await verifyStoredReceipt(s.license_key || "", s.license_domain || "", s.license_signature || "");
  const currentDomain = new URL(request.url).hostname.replace(/^www\./, "");
  return json({
    ok: true,
    license: {
      key: s.license_key || "",
      domain: s.license_domain || "",
      buyer: s.license_buyer || "",
      activatedAt: s.license_activated_at || "",
      valid,
      currentDomain,
      domainMatch: !!s.license_domain && s.license_domain.replace(/^www\./, "") === currentDomain
    }
  });
}, "onRequestGet");

// lib/password.ts
var ITERATIONS = 1e5;
var SALT_BYTES = 16;
var HASH_BYTES = 32;
function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
__name(fromHex, "fromHex");
async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    HASH_BYTES * 8
  );
  return toHex(bits);
}
__name(derive, "derive");
async function hashPassword(password) {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await derive(password, salt, ITERATIONS);
  return `pbkdf2-sha256$${ITERATIONS}$${toHex(salt)}$${hash}`;
}
__name(hashPassword, "hashPassword");
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
__name(timingSafeEqual, "timingSafeEqual");
async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = parseInt(parts[1], 10);
  if (!iterations || iterations < 1 || iterations > 1e6) return false;
  try {
    const candidate = await derive(password, fromHex(parts[2]), iterations);
    return timingSafeEqual(candidate, parts[3]);
  } catch {
    return false;
  }
}
__name(verifyPassword, "verifyPassword");

// api/admin/login.ts
var onRequestPost15 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const username = String(body?.username ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!username || !password) return err(400, "invalid", "Enter username and password.");
  const admin = await env.DB.prepare("SELECT * FROM admins WHERE username = ?").bind(username).first();
  if (!admin || !await verifyPassword(password, admin.password_hash)) {
    return err(401, "bad_credentials", "Incorrect username or password.");
  }
  const token = await createAdminSession(env, admin.id);
  return json({ ok: true, admin: { id: admin.id, username: admin.username } }, 200, { "set-cookie": adminCookieHeader(token) });
}, "onRequestPost");

// api/admin/logo.ts
var MAX_BYTES2 = 200 * 1024 * 1024;
var MIME_BY_EXT2 = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  svg: "image/svg+xml",
  webp: "image/webp",
  gif: "image/gif"
};
var onRequestPost16 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  let body;
  try {
    body = await request.json();
  } catch {
    return err(400, "bad_json", "Bad request.");
  }
  if (body.op === "start") {
    const ext = String(body.ext || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const mime = MIME_BY_EXT2[ext];
    if (!mime) return err(400, "bad_type", "Only PNG, JPG, SVG or WebP logo files are allowed.");
    const size = Number(body.size) || 0;
    if (!size) return err(400, "bad_size", "Missing file size.");
    await env.DB.prepare("DELETE FROM logo_chunks").run();
    return json({ ok: true, mime });
  }
  if (body.op === "chunk") {
    const data = String(body.data || "");
    if (!data || data.length > 6e4) return err(400, "bad_chunk", "Bad data.");
    const row = await env.DB.prepare("SELECT COALESCE(MAX(idx), -1) AS m FROM logo_chunks").first();
    await env.DB.prepare("INSERT INTO logo_chunks (idx, data) VALUES (?, ?)").bind((row?.m ?? -1) + 1, data).run();
    return json({ ok: true });
  }
  if (body.op === "finish") {
    const name = String(body.name || "logo").slice(0, 80);
    const mime = String(body.mime || "");
    if (!Object.values(MIME_BY_EXT2).includes(mime)) return err(400, "bad_type", "Logo file type is not valid.");
    const row = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(data)), 0) AS len FROM logo_chunks").first();
    if (!row || row.n === 0) return err(400, "no_data", "Logo data not found \u2014 please upload again.");
    const approxBytes = Math.floor(row.len * 0.75);
    if (approxBytes > MAX_BYTES2) {
      await env.DB.prepare("DELETE FROM logo_chunks").run();
      return err(400, "too_big", "File is too large.");
    }
    await setSettings(env, { logo_name: name, logo_mime: mime, logo_size: String(approxBytes) });
    return json({ ok: true, name });
  }
  return err(400, "bad_op", "Bad request.");
}, "onRequestPost");
var onRequestDelete5 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  await env.DB.prepare("DELETE FROM logo_chunks").run();
  await setSettings(env, { logo_name: "", logo_mime: "", logo_size: "" });
  return json({ ok: true });
}, "onRequestDelete");

// api/admin/logout.ts
var onRequestPost17 = /* @__PURE__ */ __name(async ({ request, env }) => {
  await destroyAdminSession(env, request);
  return json({ ok: true }, 200, { "set-cookie": clearAdminCookieHeader() });
}, "onRequestPost");

// api/admin/me.ts
var onRequestGet12 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  return json({ ok: true, admin: { id: auth.admin.id, username: auth.admin.username } });
}, "onRequestGet");

// api/admin/media.ts
var MIMES2 = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
var onRequestPost18 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body?.op) return err(400, "bad_op", "Missing op.");
  if (body.op === "start") {
    const id2 = "m" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
    await env.DB.prepare("INSERT INTO media (id) VALUES (?)").bind(id2).run();
    return json({ ok: true, id: id2 });
  }
  const id = String(body.id || "");
  if (!id) return err(400, "bad_id", "Missing media id.");
  if (body.op === "chunk") {
    const data = String(body.data || "");
    if (!data || data.length > 6e4) return err(400, "bad_chunk", "Bad data.");
    const row = await env.DB.prepare("SELECT COALESCE(MAX(idx), -1) AS m FROM media_chunks WHERE media_id = ?").bind(id).first();
    await env.DB.prepare("INSERT INTO media_chunks (media_id, idx, data) VALUES (?, ?, ?)").bind(id, (row?.m ?? -1) + 1, data).run();
    return json({ ok: true });
  }
  if (body.op === "finish") {
    const mime = MIMES2.includes(String(body.mime)) ? String(body.mime) : "image/jpeg";
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM media_chunks WHERE media_id = ?").bind(id).first();
    if (!row || row.n === 0) return err(400, "empty", "No data received.");
    await env.DB.prepare("UPDATE media SET mime = ? WHERE id = ?").bind(mime, id).run();
    return json({ ok: true, id, url: "/api/media/" + id });
  }
  if (body.op === "delete") {
    await env.DB.prepare("DELETE FROM media_chunks WHERE media_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  return err(400, "bad_op", "Unknown op.");
}, "onRequestPost");

// api/admin/nagad-test.ts
var onRequestPost19 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request) || {};
  const saved = await getSettings(env);
  const pick = /* @__PURE__ */ __name((formVal, savedVal) => String(formVal ?? savedVal ?? ""), "pick");
  const values = { nagad_pay_mode: "gateway" };
  values["nagad_merchant_id"] = pick(body.merchantId, saved.nagad_merchant_id);
  values["nagad_merchant_number"] = pick(body.merchantNumber, saved.nagad_merchant_number);
  values["nagad_private_key"] = pick(body.privateKey, saved.nagad_private_key);
  values["nagad_public_key"] = pick(body.publicKey, saved.nagad_public_key);
  values["nagad_env"] = pick(body.env, saved.nagad_env || "sandbox");
  values["nagad_base_override"] = saved.nagad_base_override || "";
  const cfg = nagadCfgFrom(values);
  if (!cfg) return err(400, "missing_credentials", "Fill in the Merchant ID and both RSA keys first \u2014 and make sure the keys are complete and valid.");
  try {
    const ip = request.headers.get("CF-Connecting-IP") || "";
    await nagadInitialize(cfg, "TEST-" + Date.now(), ip);
    return json({ ok: true, message: "Connection successful \u2014 Nagad accepted your Merchant ID and RSA keys." });
  } catch (e) {
    return err(400, "nagad_rejected", e instanceof Error ? e.message : "Nagad rejected the credentials.");
  }
}, "onRequestPost");

// api/admin/orders.ts
var onRequestGet13 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const res = await env.DB.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 200").all();
  return json({
    ok: true,
    orders: (res.results ?? []).map((o) => ({
      id: o.id,
      orderNo: o.order_no,
      name: o.name,
      phone: o.phone,
      address: o.address,
      note: o.note,
      zone: o.zone,
      items: safeJson(o.items, []),
      subtotal: o.subtotal,
      delivery: o.delivery,
      total: o.total,
      paymentMethod: o.payment_method,
      senderNo: o.sender_no,
      trxId: o.trx_id,
      paymentStatus: o.payment_status || "Unpaid",
      status: o.status,
      courier: o.courier || "",
      consignmentId: o.consignment_id || "",
      courierStatus: o.courier_status || "",
      createdAt: o.created_at
    }))
  });
}, "onRequestGet");

// api/admin/product-reviews.ts
var onRequestGet14 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const res = await env.DB.prepare("SELECT * FROM product_reviews ORDER BY id DESC LIMIT 100").all();
  return json({
    ok: true,
    reviews: (res.results ?? []).map((r) => ({
      id: r.id,
      productId: r.product_id,
      name: r.name,
      rating: r.rating,
      text: r.text,
      active: r.active === 1,
      createdAt: r.created_at
    }))
  });
}, "onRequestGet");
var onRequestPost20 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  const id = Number(body?.id ?? 0);
  const op = String(body?.op ?? "");
  if (op === "delete") {
    await env.DB.prepare("DELETE FROM product_reviews WHERE id = ?").bind(id).run();
  } else if (op === "toggle") {
    await env.DB.prepare("UPDATE product_reviews SET active = 1 - active WHERE id = ?").bind(id).run();
  } else {
    return err(400, "bad_op", "Unknown operation.");
  }
  return json({ ok: true });
}, "onRequestPost");

// api/admin/settings.ts
var EDITABLE = [
  "shop_name",
  "shop_tagline",
  "whatsapp",
  "messenger",
  "phone_display",
  "email",
  "address",
  "bkash_no",
  "nagad_no",
  "delivery_inside",
  "delivery_outside",
  "free_delivery_above",
  "bkash_pay_mode",
  "bkash_env",
  "bkash_username",
  "bkash_password",
  "bkash_app_key",
  "bkash_app_secret",
  "pay_cod",
  "pay_bkash",
  "pay_nagad",
  "nagad_pay_mode",
  "nagad_env",
  "nagad_merchant_id",
  "nagad_merchant_number",
  "nagad_private_key",
  "nagad_public_key",
  "announcement",
  "hero_title",
  "hero_headline",
  "hero_cta_text",
  "hero_cta_link",
  "hero_sub",
  "hero_image",
  "hero_image_2",
  "hero_tag",
  "stats_list",
  "offer_title",
  "offer_sub",
  "offer_image",
  "coupon_code",
  "coupon_percent",
  "popup_enabled",
  "popup_image",
  "popup_title",
  "popup_sub",
  "popup_link",
  "sec_title_categories",
  "sec_title_topselling",
  "sec_title_justforyou",
  "why_title",
  "facebook_url",
  "instagram_url",
  "youtube_url",
  "footer_quick_title",
  "footer_imp_title",
  "show_categories",
  "show_offer",
  "show_reviews",
  "show_faq",
  "theme",
  "sections",
  "pathao_client_id",
  "pathao_client_secret",
  "pathao_username",
  "pathao_password",
  "pathao_store_id",
  "steadfast_api_key",
  "steadfast_secret_key",
  "default_courier",
  "invoice_note",
  "trk_meta_pixel_on",
  "trk_meta_pixel_id",
  "trk_meta_capi_on",
  "trk_meta_token",
  "trk_meta_test_code",
  "trk_gtm_on",
  "trk_gtm_id",
  "trk_ga4_on",
  "trk_ga4_id",
  "trk_tiktok_on",
  "trk_tiktok_id",
  "trk_custom_head",
  "trk_custom_body_end",
  "seo_home_title",
  "seo_description",
  "seo_og_image",
  "seo_gsc_code",
  "seo_indexnow_key",
  "seo_robots"
];
var onRequestGet15 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const all = await getSettings(env);
  return json({ ok: true, settings: all });
}, "onRequestGet");
var onRequestPost21 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const entries = {};
  for (const k of EDITABLE) {
    if (body[k] !== void 0) entries[k] = String(body[k]).slice(0, k === "theme" ? 1e3 : k === "trk_custom_head" || k === "trk_custom_body_end" || k === "seo_robots" ? 8e3 : 2e3);
  }
  for (const nk of ["delivery_inside", "delivery_outside", "free_delivery_above"]) {
    if (entries[nk] !== void 0) {
      const n = Math.max(0, Math.floor(Number(entries[nk]) || 0));
      entries[nk] = String(n);
    }
  }
  for (const bk of ["show_categories", "show_offer", "show_reviews", "show_faq", "popup_enabled", "trk_meta_pixel_on", "trk_meta_capi_on", "trk_gtm_on", "trk_ga4_on", "trk_tiktok_on"]) {
    if (entries[bk] !== void 0) entries[bk] = entries[bk] === "0" || entries[bk] === "false" ? "0" : "1";
  }
  if (entries.coupon_percent !== void 0) {
    entries.coupon_percent = String(Math.max(0, Math.min(90, Math.floor(Number(entries.coupon_percent) || 0))));
  }
  if (entries.coupon_code !== void 0) {
    entries.coupon_code = entries.coupon_code.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);
  }
  if (entries.theme !== void 0) {
    try {
      const t = JSON.parse(entries.theme);
      for (const ck of ["brand", "dark", "accent", "soft"]) {
        if (!/^#[0-9a-fA-F]{6}$/.test(String(t[ck] ?? ""))) return err(400, "invalid_theme", "Invalid theme colour.");
      }
    } catch {
      return err(400, "invalid_theme", "Invalid theme data.");
    }
  }
  if (entries.sections !== void 0) {
    try {
      const s = JSON.parse(entries.sections);
      if (!s || typeof s !== "object" || Array.isArray(s)) throw new Error("not-object");
      const clean = {};
      for (const [k, v] of Object.entries(s)) {
        clean[k.slice(0, 40)] = !(v === false || v === "0" || v === 0);
      }
      entries.sections = JSON.stringify(clean);
    } catch {
      return err(400, "invalid_sections", "Invalid sections data.");
    }
  }
  await setSettings(env, entries);
  return json({ ok: true });
}, "onRequestPost");

// api/admin/stats.ts
var onRequestGet16 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const db = env.DB;
  const [total, pending, deliveredRev, todayCount, prodCount, custCount, revenue, todayRevRow, statusRows, dayRows, itemRows, lowStockRows, recentRows] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS n FROM orders").first(),
    db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'New'").first(),
    db.prepare("SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status = 'Delivered'").first(),
    db.prepare("SELECT COUNT(*) AS n FROM orders WHERE date(created_at) = date('now')").first(),
    db.prepare("SELECT COUNT(*) AS n FROM products").first(),
    db.prepare("SELECT COUNT(DISTINCT phone) AS n FROM orders").first(),
    db.prepare("SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status != 'Cancelled'").first(),
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS s FROM orders WHERE date(created_at) = date('now')").first(),
    db.prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status").all(),
    db.prepare(
      "SELECT date(created_at) AS d, COUNT(*) AS n, COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS s FROM orders WHERE date(created_at) >= date('now', '-6 days') GROUP BY d"
    ).all(),
    db.prepare("SELECT items FROM orders WHERE status != 'Cancelled'").all(),
    db.prepare("SELECT id, name, stock FROM products WHERE active = 1 AND stock <= 5 ORDER BY stock ASC, name ASC LIMIT 8").all(),
    db.prepare("SELECT id, order_no, name, total, status, created_at FROM orders ORDER BY id DESC LIMIT 5").all()
  ]);
  const byDay = new Map((dayRows.results ?? []).map((r) => [r.d, r]));
  const last7days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    const row = byDay.get(d);
    last7days.push({ date: d, orders: row?.n ?? 0, revenue: row?.s ?? 0 });
  }
  const byStatus = {};
  for (const s of ORDER_STATUSES) byStatus[s] = 0;
  for (const r of statusRows.results ?? []) byStatus[r.status] = r.n;
  const agg = /* @__PURE__ */ new Map();
  for (const row of itemRows.results ?? []) {
    let items = [];
    try {
      items = JSON.parse(row.items);
    } catch {
      items = [];
    }
    for (const it of items) {
      const key = String(it.id || it.name || "");
      if (!key) continue;
      const cur = agg.get(key) ?? { name: String(it.name || key), qty: 0, revenue: 0 };
      const qty = Math.max(0, Math.floor(Number(it.qty) || 0));
      cur.qty += qty;
      cur.revenue += (Number(it.price) || 0) * qty;
      agg.set(key, cur);
    }
  }
  const topProducts = [...agg.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 5);
  return json({
    ok: true,
    // আগের ফিল্ড (পেছনের সামঞ্জস্যের জন্য)
    totalOrders: total?.n ?? 0,
    pendingOrders: pending?.n ?? 0,
    deliveredRevenue: deliveredRev?.s ?? 0,
    todayOrders: todayCount?.n ?? 0,
    totalProducts: prodCount?.n ?? 0,
    // নতুন অ্যানালিটিক্স
    totals: {
      orders: total?.n ?? 0,
      revenue: revenue?.s ?? 0,
      products: prodCount?.n ?? 0,
      customers: custCount?.n ?? 0
    },
    today: { orders: todayRevRow?.n ?? 0, revenue: todayRevRow?.s ?? 0 },
    last7days,
    byStatus,
    topProducts,
    lowStock: lowStockRows.results ?? [],
    recentOrders: (recentRows.results ?? []).map((r) => ({
      id: r.id,
      orderNo: r.order_no,
      name: r.name,
      total: r.total,
      status: r.status,
      createdAt: r.created_at
    }))
  });
}, "onRequestGet");

// api/admin/tickets.ts
async function fullList(env) {
  const res = await env.DB.prepare(
    "SELECT t.*, c.name AS cname, c.phone AS cphone FROM support_tickets t LEFT JOIN customers c ON c.id = t.customer_id ORDER BY t.updated_at DESC, t.id DESC LIMIT 100"
  ).all();
  const out = [];
  for (const t of res.results ?? []) {
    const msgs = await env.DB.prepare("SELECT sender, body, created_at FROM ticket_messages WHERE ticket_id = ? ORDER BY id ASC").bind(t.id).all();
    out.push({
      id: t.id,
      subject: t.subject,
      topic: t.topic || "General Support",
      status: t.status,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      customer: { name: t.cname || "", phone: t.cphone || "" },
      messages: (msgs.results ?? []).map((m) => ({ sender: m.sender, body: m.body, createdAt: m.created_at }))
    });
  }
  return out;
}
__name(fullList, "fullList");
var onRequestGet17 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  return json({ ok: true, tickets: await fullList(env) });
}, "onRequestGet");
var onRequestPost22 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  const op = String(body?.op ?? "reply");
  const ticketId = Number(body?.ticketId ?? 0);
  const ticket = await env.DB.prepare("SELECT id FROM support_tickets WHERE id = ?").bind(ticketId).first();
  if (!ticket) return err(404, "not_found", "Ticket not found.");
  if (op === "status") {
    const status = String(body?.status ?? "");
    if (!["Open", "Answered", "Closed"].includes(status)) return err(400, "bad_status", "Invalid status.");
    await env.DB.prepare("UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(status, ticketId).run();
    return json({ ok: true, tickets: await fullList(env) });
  }
  const text = String(body?.body ?? "").trim().slice(0, 2e3);
  if (text.length < 2) return err(400, "empty", "Please write a reply.");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO ticket_messages (ticket_id, sender, body) VALUES (?, 'admin', ?)").bind(ticketId, text),
    env.DB.prepare("UPDATE support_tickets SET status = 'Answered', updated_at = datetime('now') WHERE id = ?").bind(ticketId)
  ]);
  return json({ ok: true, tickets: await fullList(env) });
}, "onRequestPost");

// lib/customer.ts
var CUSTOMER_COOKIE = "shop_customer";
var CUSTOMER_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
function customerCookieHeader(token) {
  const maxAge = Math.floor(CUSTOMER_TTL_MS / 1e3);
  return `${CUSTOMER_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
__name(customerCookieHeader, "customerCookieHeader");
function clearCustomerCookieHeader() {
  return `${CUSTOMER_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}
__name(clearCustomerCookieHeader, "clearCustomerCookieHeader");
async function createCustomerSession(env, customerId) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await env.DB.prepare("INSERT INTO customer_sessions (token_hash, customer_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(tokenHash, customerId, now, now + CUSTOMER_TTL_MS).run();
  return token;
}
__name(createCustomerSession, "createCustomerSession");
async function destroyCustomerSession(env, request) {
  const token = readCookie(request, CUSTOMER_COOKIE);
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(tokenHash).run();
}
__name(destroyCustomerSession, "destroyCustomerSession");
async function getSessionCustomer(env, request) {
  const token = readCookie(request, CUSTOMER_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT s.expires_at AS _exp, c.* FROM customer_sessions s JOIN customers c ON c.id = s.customer_id WHERE s.token_hash = ?"
  ).bind(tokenHash).first();
  if (!row) return null;
  if (row._exp < Date.now()) {
    await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return row;
}
__name(getSessionCustomer, "getSessionCustomer");
async function requireCustomer(env, request) {
  const customer = await getSessionCustomer(env, request);
  if (!customer) return { response: err(401, "login_required", "Please sign in first.") };
  return { customer };
}
__name(requireCustomer, "requireCustomer");
function publicCustomer(c) {
  return { id: c.id, name: c.name, phone: c.phone, email: c.email, avatar: c.avatar || "", createdAt: c.created_at };
}
__name(publicCustomer, "publicCustomer");

// api/customer/addresses.ts
function pub2(a) {
  return {
    id: a.id,
    label: a.label,
    name: a.name,
    phone: a.phone,
    address: a.address,
    district: a.district,
    thana: a.thana,
    isDefault: a.is_default === 1,
    createdAt: a.created_at
  };
}
__name(pub2, "pub");
async function list(env, customerId) {
  const res = await env.DB.prepare(
    "SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, id DESC"
  ).bind(customerId).all();
  return (res.results ?? []).map(pub2);
}
__name(list, "list");
var onRequestGet18 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  return json({ ok: true, addresses: await list(env, auth.customer.id) });
}, "onRequestGet");
var onRequestPost23 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const cid = auth.customer.id;
  const body = await readJson(request);
  const op = String(body?.op ?? "upsert");
  if (op === "delete" || op === "default") {
    const id2 = Number(body?.id ?? 0);
    const own = await env.DB.prepare("SELECT id FROM customer_addresses WHERE id = ? AND customer_id = ?").bind(id2, cid).first();
    if (!own) return err(404, "not_found", "Address not found.");
    if (op === "delete") {
      await env.DB.prepare("DELETE FROM customer_addresses WHERE id = ?").bind(id2).run();
    } else {
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?").bind(cid),
        env.DB.prepare("UPDATE customer_addresses SET is_default = 1 WHERE id = ?").bind(id2)
      ]);
    }
    return json({ ok: true, addresses: await list(env, cid) });
  }
  const label = String(body?.label ?? "Home").trim().slice(0, 30) || "Home";
  const name = String(body?.name ?? "").trim();
  const phone = normalizePhone(body?.phone);
  const address = String(body?.address ?? "").trim();
  const district = String(body?.district ?? "").trim();
  const thana = String(body?.thana ?? "").trim();
  const isDefault = body?.isDefault ? 1 : 0;
  const id = Number(body?.id ?? 0);
  if (name.length < 3) return err(400, "invalid_name", "Please enter the full name for this address.");
  if (!isValidBdPhone(phone)) return err(400, "invalid_phone", "Please enter a valid mobile number (01XXXXXXXXX).");
  if (address.length < 8) return err(400, "invalid_address", "Please enter the full address.");
  if (!district) return err(400, "invalid_district", "Please select a district.");
  if (!thana) return err(400, "invalid_thana", "Please select a thana.");
  if (id > 0) {
    const own = await env.DB.prepare("SELECT id FROM customer_addresses WHERE id = ? AND customer_id = ?").bind(id, cid).first();
    if (!own) return err(404, "not_found", "Address not found.");
    if (isDefault) await env.DB.prepare("UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?").bind(cid).run();
    await env.DB.prepare("UPDATE customer_addresses SET label = ?, name = ?, phone = ?, address = ?, district = ?, thana = ?, is_default = ? WHERE id = ?").bind(label, name, phone, address, district, thana, isDefault, id).run();
  } else {
    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id = ?").bind(cid).first();
    const makeDefault = isDefault || (count?.n ?? 0) === 0 ? 1 : 0;
    if (makeDefault) await env.DB.prepare("UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?").bind(cid).run();
    await env.DB.prepare("INSERT INTO customer_addresses (customer_id, label, name, phone, address, district, thana, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(cid, label, name, phone, address, district, thana, makeDefault).run();
  }
  return json({ ok: true, addresses: await list(env, cid) });
}, "onRequestPost");

// api/customer/coupons.ts
var onRequestGet19 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  let coupons = [];
  try {
    const res = await env.DB.prepare(
      "SELECT code, type, value, expires_on FROM coupons WHERE active = 1 AND (expires_on = '' OR expires_on >= ?) ORDER BY id DESC"
    ).bind(today).all();
    coupons = (res.results ?? []).map((c) => ({ code: c.code, type: c.type, value: c.value, percent: c.type === "percent" ? c.value : 0, expiresOn: c.expires_on }));
  } catch {
  }
  if (!coupons.length) {
    const s = await getSettings(env, ["coupon_code", "coupon_percent"]);
    const code = String(s.coupon_code || "").trim().toUpperCase();
    const percent = Math.max(0, Math.min(90, Number(s.coupon_percent || 0)));
    if (code && percent > 0) coupons = [{ code, percent, type: "percent", value: percent, expiresOn: "" }];
  }
  return json({ ok: true, coupons });
}, "onRequestGet");

// api/customer/delete.ts
var onRequestPost24 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  const password = String(body?.password ?? "");
  if (!await verifyPassword(password, auth.customer.password_hash)) {
    return err(400, "wrong_password", "Your password is not correct \u2014 the account was not deleted.");
  }
  const id = auth.customer.id;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").bind(id),
    env.DB.prepare("DELETE FROM customer_addresses WHERE customer_id = ?").bind(id),
    env.DB.prepare("DELETE FROM customers WHERE id = ?").bind(id)
  ]);
  return json({ ok: true }, 200, { "set-cookie": clearCustomerCookieHeader() });
}, "onRequestPost");

// api/customer/login.ts
var onRequestPost25 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const identifier = String(body?.identifier ?? "").trim();
  const password = String(body?.password ?? "");
  if (!identifier || !password) return err(400, "missing_fields", "Please enter your mobile number or email and your password.");
  const phone = normalizePhone(identifier);
  let customer = null;
  if (isValidBdPhone(phone)) {
    customer = await env.DB.prepare("SELECT * FROM customers WHERE phone = ?").bind(phone).first();
  } else {
    customer = await env.DB.prepare("SELECT * FROM customers WHERE email = ?").bind(identifier.toLowerCase()).first();
  }
  if (!customer || !await verifyPassword(password, customer.password_hash)) {
    return err(401, "invalid_credentials", "Mobile/email or password did not match. Please try again.");
  }
  const token = await createCustomerSession(env, customer.id);
  return json({ ok: true, customer: publicCustomer(customer) }, 200, { "set-cookie": customerCookieHeader(token) });
}, "onRequestPost");

// api/customer/logout.ts
var onRequestPost26 = /* @__PURE__ */ __name(async ({ request, env }) => {
  await destroyCustomerSession(env, request);
  return json({ ok: true }, 200, { "set-cookie": clearCustomerCookieHeader() });
}, "onRequestPost");

// api/customer/me.ts
var onRequestGet20 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const customer = await getSessionCustomer(env, request);
  if (!customer) return json({ ok: true, customer: null, orders: [] });
  const res = await env.DB.prepare(
    "SELECT order_no, items, total, status, created_at FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 50"
  ).bind(customer.phone).all();
  return json({
    ok: true,
    customer: publicCustomer(customer),
    orders: (res.results ?? []).map((o) => ({
      orderNo: o.order_no,
      items: safeJson(o.items, []).map((i) => ({ name: i.name, qty: i.qty })),
      total: o.total,
      status: o.status,
      createdAt: o.created_at
    }))
  });
}, "onRequestGet");

// api/customer/password.ts
var onRequestPost27 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  const current = String(body?.current ?? "");
  const next = String(body?.next ?? "");
  if (!await verifyPassword(current, auth.customer.password_hash)) {
    return err(400, "wrong_password", "Your current password is not correct.");
  }
  if (next.length < 6) return err(400, "weak_password", "New password must be at least 6 characters.");
  await env.DB.prepare("UPDATE customers SET password_hash = ? WHERE id = ?").bind(await hashPassword(next), auth.customer.id).run();
  return json({ ok: true });
}, "onRequestPost");

// api/customer/profile.ts
var onRequestPost28 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const me = auth.customer;
  const body = await readJson(request);
  const name = String(body?.name ?? "").trim();
  const email = String(body?.email ?? "").trim().toLowerCase();
  const phone = normalizePhone(body?.phone);
  const avatar = String(body?.avatar ?? "");
  if (name.length < 3) return err(400, "invalid_name", "Please enter your full name.");
  if (!isValidBdPhone(phone)) return err(400, "invalid_phone", "Please enter a valid mobile number (01XXXXXXXXX).");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, "invalid_email", "Please enter a valid email address, or leave it empty.");
  if (avatar && (!avatar.startsWith("data:image/") || avatar.length > 9e5)) {
    return err(400, "invalid_avatar", "That photo could not be used \u2014 please pick a smaller image.");
  }
  const phoneRow = await env.DB.prepare("SELECT id FROM customers WHERE phone = ? AND id != ?").bind(phone, me.id).first();
  if (phoneRow) return err(409, "phone_taken", "This mobile number is already used by another account.");
  if (email) {
    const emailRow = await env.DB.prepare("SELECT id FROM customers WHERE email = ? AND id != ?").bind(email, me.id).first();
    if (emailRow) return err(409, "email_taken", "This email is already used by another account.");
  }
  await env.DB.prepare("UPDATE customers SET name = ?, email = ?, phone = ?, avatar = ? WHERE id = ?").bind(name, email, phone, avatar, me.id).run();
  const fresh = await env.DB.prepare("SELECT * FROM customers WHERE id = ?").bind(me.id).first();
  return json({ ok: true, customer: publicCustomer(fresh ?? me) });
}, "onRequestPost");

// api/customer/register.ts
var onRequestPost29 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const name = String(body?.name ?? "").trim();
  const phone = normalizePhone(body?.phone);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (name.length < 3) return err(400, "invalid_name", "Please enter your full name.");
  if (!isValidBdPhone(phone)) return err(400, "invalid_phone", "Please enter a valid mobile number (01XXXXXXXXX).");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, "invalid_email", "Please enter a valid email address, or leave it empty.");
  if (password.length < 6) return err(400, "weak_password", "Password must be at least 6 characters.");
  const existing = await env.DB.prepare("SELECT id FROM customers WHERE phone = ?").bind(phone).first();
  if (existing) return err(409, "phone_taken", "An account with this mobile number already exists. Please sign in.");
  const passwordHash = await hashPassword(password);
  const ins = await env.DB.prepare("INSERT INTO customers (name, phone, email, password_hash) VALUES (?, ?, ?, ?)").bind(name, phone, email, passwordHash).run();
  const customer = await env.DB.prepare("SELECT * FROM customers WHERE id = ?").bind(ins.meta.last_row_id).first();
  if (!customer) return err(500, "register_failed", "Could not create the account. Please try again.");
  const token = await createCustomerSession(env, customer.id);
  return json({ ok: true, customer: publicCustomer(customer) }, 200, { "set-cookie": customerCookieHeader(token) });
}, "onRequestPost");

// api/customer/reviews.ts
async function deliveredProducts(env, phone) {
  const res = await env.DB.prepare("SELECT items FROM orders WHERE phone = ? AND status = 'Delivered' ORDER BY id DESC LIMIT 50").bind(phone).all();
  const seen = /* @__PURE__ */ new Map();
  for (const row of res.results ?? []) {
    const items = safeJson(row.items, []);
    for (const it of items) {
      if (it.id && !seen.has(it.id)) seen.set(it.id, it.name || it.id);
    }
  }
  return [...seen.entries()].map(([id, name]) => ({ id, name }));
}
__name(deliveredProducts, "deliveredProducts");
var onRequestGet21 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const bought = await deliveredProducts(env, auth.customer.phone);
  const mine = await env.DB.prepare("SELECT * FROM product_reviews WHERE customer_id = ? ORDER BY id DESC").bind(auth.customer.id).all();
  const myByProduct = new Map((mine.results ?? []).map((r) => [r.product_id, r]));
  const reviewable = bought.map((p) => {
    const r = myByProduct.get(p.id);
    return {
      productId: p.id,
      name: p.name,
      review: r ? { id: r.id, rating: r.rating, text: r.text, active: r.active === 1, createdAt: r.created_at } : null
    };
  });
  return json({ ok: true, reviewable });
}, "onRequestGet");
var onRequestPost30 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  const productId = String(body?.productId ?? "");
  const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating ?? 5))));
  const text = String(body?.text ?? "").trim().slice(0, 1e3);
  const bought = await deliveredProducts(env, auth.customer.phone);
  const prod = bought.find((p) => p.id === productId);
  if (!prod) return err(400, "not_purchased", "You can review only products you have bought and received.");
  const existing = await env.DB.prepare("SELECT id FROM product_reviews WHERE customer_id = ? AND product_id = ?").bind(auth.customer.id, productId).first();
  if (existing) {
    await env.DB.prepare("UPDATE product_reviews SET rating = ?, text = ?, name = ? WHERE id = ?").bind(rating, text, auth.customer.name, existing.id).run();
  } else {
    await env.DB.prepare("INSERT INTO product_reviews (product_id, customer_id, name, rating, text) VALUES (?, ?, ?, ?, ?)").bind(productId, auth.customer.id, auth.customer.name, rating, text).run();
  }
  return json({ ok: true });
}, "onRequestPost");

// api/customer/tickets.ts
var TOPICS = ["General Support", "Technical Issue", "Order Issue", "Payment Issue"];
async function myTickets(env, customerId) {
  const res = await env.DB.prepare("SELECT * FROM support_tickets WHERE customer_id = ? ORDER BY updated_at DESC, id DESC LIMIT 50").bind(customerId).all();
  const out = [];
  for (const t of res.results ?? []) {
    const msgs = await env.DB.prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id ASC").bind(t.id).all();
    out.push({
      id: t.id,
      subject: t.subject,
      topic: t.topic || "General Support",
      status: t.status,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      messages: (msgs.results ?? []).map((m) => ({ sender: m.sender, body: m.body, createdAt: m.created_at }))
    });
  }
  return out;
}
__name(myTickets, "myTickets");
var onRequestGet22 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  return json({ ok: true, tickets: await myTickets(env, auth.customer.id) });
}, "onRequestGet");
var onRequestPost31 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ("response" in auth) return auth.response;
  const cid = auth.customer.id;
  const body = await readJson(request);
  const op = String(body?.op ?? "create");
  const text = String(body?.body ?? "").trim().slice(0, 2e3);
  if (op === "reply") {
    const ticketId = Number(body?.ticketId ?? 0);
    const own = await env.DB.prepare("SELECT id, status FROM support_tickets WHERE id = ? AND customer_id = ?").bind(ticketId, cid).first();
    if (!own) return err(404, "not_found", "Ticket not found.");
    if (own.status === "Closed") return err(400, "closed", "This ticket is closed. Please open a new ticket.");
    if (text.length < 2) return err(400, "empty", "Please write a message.");
    await env.DB.batch([
      env.DB.prepare("INSERT INTO ticket_messages (ticket_id, sender, body) VALUES (?, 'customer', ?)").bind(ticketId, text),
      env.DB.prepare("UPDATE support_tickets SET status = 'Open', updated_at = datetime('now') WHERE id = ?").bind(ticketId)
    ]);
    return json({ ok: true, tickets: await myTickets(env, cid) });
  }
  const subject = String(body?.subject ?? "").trim().slice(0, 120);
  const topicIn = String(body?.topic ?? "");
  const topic = TOPICS.includes(topicIn) ? topicIn : "General Support";
  if (subject.length < 3) return err(400, "invalid_subject", "Please give your ticket a subject.");
  if (text.length < 5) return err(400, "empty", "Please describe your issue in a few words.");
  const ins = await env.DB.prepare("INSERT INTO support_tickets (customer_id, subject, topic) VALUES (?, ?, ?)").bind(cid, subject, topic).run();
  await env.DB.prepare("INSERT INTO ticket_messages (ticket_id, sender, body) VALUES (?, 'customer', ?)").bind(ins.meta.last_row_id, text).run();
  return json({ ok: true, tickets: await myTickets(env, cid) });
}, "onRequestPost");

// api/orders/coupon.ts
var onRequestPost32 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const code = String(body?.code ?? "").trim().toUpperCase();
  const subtotal = Math.max(0, Math.floor(Number(body?.subtotal) || 0));
  if (!code) return err(400, "invalid_coupon", "Enter a coupon code.");
  const c = await findCoupon(env, code);
  if (!c) return err(400, "invalid_coupon", "This coupon code is not valid.");
  return json({ ok: true, type: c.type, value: c.value, percent: c.type === "percent" ? c.value : 0, discount: couponDiscount(c, subtotal) });
}, "onRequestPost");

// api/orders/track.ts
function normalizeOrderNo(raw) {
  let s = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^\d+$/.test(s)) s = "ORD" + s;
  if (s.startsWith("ORD") && s.length > 3) s = "ORD-" + s.slice(3);
  return s;
}
__name(normalizeOrderNo, "normalizeOrderNo");
var onRequestPost33 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const body = await readJson(request);
  const phone = normalizePhone(body?.phone);
  const orderNo = normalizeOrderNo(body?.orderNo);
  if (!isValidBdPhone(phone)) return err(400, "invalid_phone", "Please enter a valid mobile number (01XXXXXXXXX).");
  if (!orderNo) return err(400, "order_no_required", "Please enter your order number (e.g. ORD-123456).");
  const res = await env.DB.prepare(
    "SELECT order_no, items, total, status, created_at FROM orders WHERE phone = ? AND UPPER(order_no) = ? LIMIT 1"
  ).bind(phone, orderNo).all();
  return json({
    ok: true,
    orders: (res.results ?? []).map((o) => ({
      orderNo: o.order_no,
      items: safeJson(o.items, []).map((i) => ({ name: i.name, qty: i.qty })),
      total: o.total,
      status: o.status,
      createdAt: o.created_at
    }))
  });
}, "onRequestPost");

// api/media/[id].ts
var onRequestGet23 = /* @__PURE__ */ __name(async ({ env, params }) => {
  const id = String(params.id || "");
  if (!id) return new Response("Not found", { status: 404 });
  const meta = await env.DB.prepare("SELECT mime FROM media WHERE id = ?").bind(id).first();
  if (!meta) return new Response("Not found", { status: 404 });
  const rows = await env.DB.prepare("SELECT data FROM media_chunks WHERE media_id = ? ORDER BY idx").bind(id).all();
  const parts = rows.results ?? [];
  if (!parts.length) return new Response("Not found", { status: 404 });
  const b64 = parts.map((r) => r.data).join("");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    headers: { "content-type": meta.mime, "cache-control": "public, max-age=31536000, immutable" }
  });
}, "onRequestGet");

// api/font.ts
var onRequestGet24 = /* @__PURE__ */ __name(async ({ env }) => {
  const s = await getSettings(env, ["font_mime"]);
  if (!s.font_mime) return new Response("Not found", { status: 404 });
  const res = await env.DB.prepare("SELECT data FROM font_chunks ORDER BY idx").all();
  const chunks = res.results ?? [];
  if (!chunks.length) return new Response("Not found", { status: 404 });
  const b64 = chunks.map((c) => c.data).join("");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    headers: {
      "content-type": s.font_mime,
      "cache-control": "public, max-age=86400"
    }
  });
}, "onRequestGet");

// api/logo.ts
var onRequestGet25 = /* @__PURE__ */ __name(async ({ env }) => {
  const s = await getSettings(env, ["logo_mime"]);
  if (!s.logo_mime) return new Response("Not found", { status: 404 });
  const res = await env.DB.prepare("SELECT data FROM logo_chunks ORDER BY idx").all();
  const chunks = res.results ?? [];
  if (!chunks.length) return new Response("Not found", { status: 404 });
  const b64 = chunks.map((c) => c.data).join("");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    headers: {
      "content-type": s.logo_mime,
      "cache-control": "public, max-age=86400"
    }
  });
}, "onRequestGet");

// api/product-video.ts
var onRequestGet26 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!id) return err(400, "bad_id", "Video ID is required.");
  const meta = await env.DB.prepare("SELECT mime, size FROM product_videos WHERE product_id = ?").bind(id).first();
  if (!meta) return err(404, "not_found", "Video not found.");
  const res = await env.DB.prepare("SELECT data FROM product_video_chunks WHERE product_id = ? ORDER BY idx ASC").bind(id).all();
  const chunks = res.results ?? [];
  if (!chunks.length) return err(404, "not_found", "Video not found.");
  const parts = [];
  let total = 0;
  for (const c of chunks) {
    const bin = atob(c.data);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    parts.push(u8);
    total += u8.length;
  }
  const full = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    full.set(p, off);
    off += p.length;
  }
  const headers = {
    "content-type": meta.mime || "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400"
  };
  const range = request.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      const start = m[1] === "" ? 0 : parseInt(m[1], 10);
      const end = m[2] === "" ? total - 1 : Math.min(parseInt(m[2], 10), total - 1);
      if (start <= end && start < total) {
        const slice = full.subarray(start, end + 1);
        headers["content-range"] = `bytes ${start}-${end}/${total}`;
        headers["content-length"] = String(slice.length);
        return new Response(slice, { status: 206, headers });
      }
    }
    headers["content-range"] = `bytes */${total}`;
    return new Response(null, { status: 416, headers });
  }
  headers["content-length"] = String(total);
  return new Response(full, { status: 200, headers });
}, "onRequestGet");

// api/reviews.ts
var onRequestGet27 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const url = new URL(request.url);
  const product = (url.searchParams.get("product") || "").slice(0, 80);
  if (!product) return json({ ok: true, reviews: [], count: 0, average: 0 });
  const res = await env.DB.prepare(
    "SELECT name, rating, text, created_at FROM product_reviews WHERE product_id = ? AND active = 1 ORDER BY id DESC LIMIT 50"
  ).bind(product).all();
  const rows = res.results ?? [];
  const avg = rows.length ? Math.round(rows.reduce((s, r) => s + r.rating, 0) / rows.length * 10) / 10 : 0;
  return json({
    ok: true,
    count: rows.length,
    average: avg,
    reviews: rows.map((r) => ({ name: r.name, rating: r.rating, text: r.text, createdAt: r.created_at }))
  });
}, "onRequestGet");

// api/setup.ts
var onRequestGet28 = /* @__PURE__ */ __name(async ({ env }) => {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM admins").first();
  return json({ ok: true, setupDone: (row?.n ?? 0) > 0 });
}, "onRequestGet");
var onRequestPost34 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM admins").first();
  if ((existing?.n ?? 0) > 0) return err(409, "already_setup", "Setup is already complete \u2014 please log in to the admin panel.");
  const body = await readJson(request);
  if (!body) return err(400, "bad_json", "Invalid request data.");
  const shopName = String(body.shopName ?? "").trim();
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const licenseKey = String(body.licenseKey ?? "").trim().toUpperCase();
  const host = new URL(request.url).hostname.replace(/^www\./, "");
  const domain = String(body.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "") || host;
  if (shopName.length < 2) return err(400, "invalid", "Please enter your shop name.");
  if (username.length < 3) return err(400, "invalid", "Username must be at least 3 characters.");
  if (password.length < 8) return err(400, "invalid", "Password must be at least 8 characters.");
  if (!licenseKey) return err(400, "invalid", "Enter your license key \u2014 you received it in your Toiri Tech dashboard after purchase.");
  const act = await activateLicense(licenseKey, domain);
  if (!act.ok) return err(400, "license_failed", act.message);
  const lic = act.license;
  const verified = await verifyStoredReceipt(lic.key, lic.domain, lic.signature);
  if (!verified) return err(400, "license_failed", "Could not verify the license receipt \u2014 please try again.");
  const pwHash = await hashPassword(password);
  const ins = await env.DB.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)").bind(username, pwHash).run();
  const adminId = Number(ins.meta.last_row_id);
  await setSettings(env, {
    shop_name: shopName,
    license_key: lic.key,
    license_domain: lic.domain,
    license_signature: lic.signature,
    license_buyer: lic.buyerName,
    license_activated_at: lic.activatedAt,
    setup_done: "1"
  });
  const token = await createAdminSession(env, adminId);
  return json({ ok: true, domain: lic.domain }, 200, { "set-cookie": adminCookieHeader(token) });
}, "onRequestPost");

// api/site-config.ts
var onRequestGet29 = /* @__PURE__ */ __name(async ({ env }) => {
  const all = await getSettings(env);
  const cats = await env.DB.prepare("SELECT id, name, image, parent FROM categories WHERE active = 1 ORDER BY sort_order ASC, name ASC").all();
  const reviews = await env.DB.prepare("SELECT id, name, text, rating, role FROM reviews WHERE active = 1 ORDER BY sort_order ASC, id ASC").all();
  const faqs = await env.DB.prepare("SELECT id, q, a FROM faqs WHERE active = 1 ORDER BY sort_order ASC, id ASC").all();
  const pages = await env.DB.prepare("SELECT slug, title, body FROM pages").all();
  const pageMap = {};
  for (const p of pages.results ?? []) pageMap[p.slug] = { title: p.title, body: p.body };
  return json({
    ok: true,
    config: publicSettings(all),
    categories: cats.results ?? [],
    reviews: reviews.results ?? [],
    faqs: faqs.results ?? [],
    pages: pageMap
  });
}, "onRequestGet");

// robots.txt.ts
var onRequestGet30 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const origin = new URL(request.url).origin;
  let body = "";
  try {
    const s = await getSettings(env, ["seo_robots"]);
    body = String(s.seo_robots || "").trim();
  } catch {
  }
  if (!body) {
    body = [
      "User-agent: *",
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /api/",
      "Disallow: /checkout",
      "Disallow: /account",
      "",
      "Sitemap: " + origin + "/sitemap.xml"
    ].join("\n");
  }
  return new Response(body + "\n", { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}, "onRequestGet");

// sitemap.xml.ts
var esc = /* @__PURE__ */ __name((v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), "esc");
var onRequestGet31 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const origin = new URL(request.url).origin;
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const urls = [
    { loc: origin + "/", mod: today, pri: "1.0" },
    { loc: origin + "/track", mod: today, pri: "0.4" },
    { loc: origin + "/contact", mod: today, pri: "0.4" },
    { loc: origin + "/cart", mod: today, pri: "0.3" }
  ];
  try {
    const cats = await env.DB.prepare("SELECT id FROM categories ORDER BY sort_order, name").all();
    for (const c of cats.results ?? []) urls.push({ loc: `${origin}/category?c=${encodeURIComponent(c.id)}`, mod: today, pri: "0.7" });
    const prods = await env.DB.prepare("SELECT id, created_at FROM products WHERE active = 1 ORDER BY created_at DESC").all();
    for (const p of prods.results ?? []) urls.push({ loc: `${origin}/product?id=${encodeURIComponent(p.id)}`, mod: String(p.created_at || today).slice(0, 10), pri: "0.8" });
    const pages = await env.DB.prepare("SELECT slug FROM pages").all();
    for (const pg of pages.results ?? []) urls.push({ loc: `${origin}/policy?slug=${encodeURIComponent(pg.slug)}`, mod: today, pri: "0.3" });
  } catch {
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.mod}</lastmod><priority>${u.pri}</priority></url>`).join("\n") + "\n</urlset>";
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}, "onRequestGet");

// _middleware.ts
var cache = null;
async function settings(env) {
  if (cache && Date.now() - cache.at < 3e4) return cache.s;
  const s = await getSettings(env);
  cache = { at: Date.now(), s };
  return s;
}
__name(settings, "settings");
var idOk = /* @__PURE__ */ __name((v) => /^[A-Za-z0-9_-]{3,80}$/.test(v), "idOk");
var escAttr = /* @__PURE__ */ __name((v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"), "escAttr");
var escJson = /* @__PURE__ */ __name((v) => JSON.stringify(v).replace(/<\//g, "<\\/"), "escJson");
var onRequest = /* @__PURE__ */ __name(async (ctx) => {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : url.pathname;
  if (/^\/[A-Za-z0-9-]{8,128}\.txt$/.test(path)) {
    try {
      const s2 = await settings(env);
      const key = String(s2.seo_indexnow_key || "").trim();
      if (key && path === "/" + key + ".txt") {
        return new Response(key, { headers: { "content-type": "text/plain; charset=utf-8" } });
      }
    } catch {
    }
  }
  const res = await next();
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("text/html") || path.startsWith("/admin") || path.startsWith("/api/")) return res;
  let s;
  try {
    s = await settings(env);
  } catch {
    return res;
  }
  const origin = url.origin;
  const shopName = s.shop_name || "My Shop";
  const on = /* @__PURE__ */ __name((k) => s[k] === "1", "on");
  const pixelId = on("trk_meta_pixel_on") && idOk(String(s.trk_meta_pixel_id || "").trim()) ? String(s.trk_meta_pixel_id).trim() : "";
  const gtmId = on("trk_gtm_on") && idOk(String(s.trk_gtm_id || "").trim()) ? String(s.trk_gtm_id).trim() : "";
  const ga4Id = on("trk_ga4_on") && idOk(String(s.trk_ga4_id || "").trim()) ? String(s.trk_ga4_id).trim() : "";
  const ttId = on("trk_tiktok_on") && idOk(String(s.trk_tiktok_id || "").trim()) ? String(s.trk_tiktok_id).trim() : "";
  let pageTitle = "";
  let pageDesc = "";
  let ogType = "website";
  let ogImage = String(s.seo_og_image || "").trim();
  let jsonLd = "";
  const canonical = origin + path + (path === "/product" && url.searchParams.get("id") ? "?id=" + encodeURIComponent(url.searchParams.get("id")) : path === "/category" && url.searchParams.get("c") ? "?c=" + encodeURIComponent(url.searchParams.get("c")) : "");
  try {
    if (path === "/" || path === "") {
      pageTitle = String(s.seo_home_title || "").trim();
      pageDesc = String(s.seo_description || "").trim();
      jsonLd = '<script type="application/ld+json">' + escJson({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", name: shopName, url: origin + "/" },
          { "@type": "WebSite", name: shopName, url: origin + "/" }
        ]
      }) + "<\/script>";
    } else if (path === "/product") {
      const pid = url.searchParams.get("id") || "";
      if (pid) {
        const p = await env.DB.prepare("SELECT id, name, description, price, old_price, images, stock, seo_title, seo_desc FROM products WHERE id = ? AND active = 1").bind(pid).first();
        if (p) {
          pageTitle = String(p.seo_title || "") || `${p.name} \u2014 ${shopName}`;
          pageDesc = String(p.seo_desc || "") || String(p.description || "").slice(0, 160);
          ogType = "product";
          let imgs = [];
          try {
            imgs = JSON.parse(String(p.images || "[]"));
          } catch {
            imgs = [];
          }
          if (imgs[0]) ogImage = String(imgs[0]).startsWith("http") ? String(imgs[0]) : origin + imgs[0];
          const rv = await env.DB.prepare("SELECT AVG(rating) AS a, COUNT(*) AS n FROM product_reviews WHERE product_id = ? AND active = 1").bind(pid).first();
          const schema = {
            "@context": "https://schema.org",
            "@type": "Product",
            name: p.name,
            description: String(p.description || "").slice(0, 500),
            image: imgs.map((i) => String(i).startsWith("http") ? String(i) : origin + i),
            offers: {
              "@type": "Offer",
              url: canonical,
              priceCurrency: "BDT",
              price: Number(p.price || 0),
              availability: Number(p.stock || 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
            }
          };
          if (rv && rv.n > 0 && rv.a) schema.aggregateRating = { "@type": "AggregateRating", ratingValue: Math.round(rv.a * 10) / 10, reviewCount: rv.n };
          jsonLd = '<script type="application/ld+json">' + escJson(schema) + "<\/script>";
        }
      }
    } else if (path === "/category") {
      const cid = url.searchParams.get("c") || "";
      if (cid) {
        const c = await env.DB.prepare("SELECT name, seo_title, seo_desc FROM categories WHERE id = ?").bind(cid).first();
        if (c) {
          pageTitle = String(c.seo_title || "") || `${c.name} \u2014 ${shopName}`;
          pageDesc = String(c.seo_desc || "") || `Shop ${c.name} at ${shopName} \u2014 home delivery with cash on delivery.`;
          jsonLd = '<script type="application/ld+json">' + escJson({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: origin + "/" },
              { "@type": "ListItem", position: 2, name: c.name, item: canonical }
            ]
          }) + "<\/script>";
        }
      }
    }
  } catch {
  }
  const head = [];
  const gsc = String(s.seo_gsc_code || "").trim();
  if (gsc) head.push(`<meta name="google-site-verification" content="${escAttr(gsc.replace(/<[^>]*>/g, "").trim())}">`);
  head.push(`<link rel="canonical" href="${escAttr(canonical)}">`);
  const ogTitle = pageTitle || shopName;
  const ogDesc = pageDesc || String(s.seo_description || "").trim();
  head.push(`<meta property="og:site_name" content="${escAttr(shopName)}">`);
  head.push(`<meta property="og:type" content="${ogType}">`);
  head.push(`<meta property="og:title" content="${escAttr(ogTitle)}">`);
  if (ogDesc) head.push(`<meta property="og:description" content="${escAttr(ogDesc)}">`);
  head.push(`<meta property="og:url" content="${escAttr(canonical)}">`);
  if (ogImage) head.push(`<meta property="og:image" content="${escAttr(ogImage.startsWith("http") ? ogImage : origin + ogImage)}">`);
  head.push('<meta name="twitter:card" content="summary_large_image">');
  if ((path === "/product" || path === "/category") && pageDesc) {
    head.push(`<meta name="description" content="${escAttr(pageDesc)}">`);
  }
  if (jsonLd) head.push(jsonLd);
  if (pixelId) {
    head.push(`<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');<\/script>`);
  }
  if (gtmId) {
    head.push(`<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');<\/script>`);
  }
  if (ga4Id) {
    head.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga4Id}"><\/script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga4Id}');<\/script>`);
  }
  if (ttId) {
    head.push(`<script>!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["track","page","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.factory=function(e){return function(){var n=ttq._i&&ttq._i[e];return n&&n.apply?n.apply(ttq,arguments):ttq.push([e].concat([].slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.factory(ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.factory.call(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,n=n||{},ttq._o=ttq._o||{},ttq._o[e]=n;var o=d.createElement("script");o.type="text/javascript",o.async=!0,o.src=r+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${ttId}');ttq.page();}(window,document,'ttq');<\/script>`);
  }
  const customHead = String(s.trk_custom_head || "");
  if (customHead) head.push(customHead);
  const bodyStart = [];
  if (gtmId) bodyStart.push(`<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtmId}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`);
  const bodyEnd = [];
  const customBody = String(s.trk_custom_body_end || "");
  if (customBody) bodyEnd.push(customBody);
  const rewriter = new HTMLRewriter();
  if (pageTitle) {
    rewriter.on("title", { element(el) {
      el.setInnerContent(pageTitle);
    } });
  }
  if (pageDesc && path === "/") {
    rewriter.on('meta[name="description"]', { element(el) {
      el.setAttribute("content", pageDesc);
    } });
  }
  rewriter.on("head", { element(el) {
    el.append(head.join("\n"), { html: true });
  } });
  if (bodyStart.length) rewriter.on("body", { element(el) {
    el.prepend(bodyStart.join("\n"), { html: true });
  } });
  if (bodyEnd.length) rewriter.on("body", { element(el) {
    el.append(bodyEnd.join("\n"), { html: true });
  } });
  return rewriter.transform(res);
}, "onRequest");

// ../.wrangler/tmp/pages-XJn8oN/functionsRoutes-0.7500005023640329.mjs
var routes = [
  {
    routePath: "/api/admin/products/video",
    mountPath: "/api/admin/products",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete]
  },
  {
    routePath: "/api/admin/products/video",
    mountPath: "/api/admin/products",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/payments/bkash/callback",
    mountPath: "/api/payments/bkash",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/payments/bkash/create",
    mountPath: "/api/payments/bkash",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/payments/nagad/callback",
    mountPath: "/api/payments/nagad",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/payments/nagad/create",
    mountPath: "/api/payments/nagad",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/admin/categories/:id",
    mountPath: "/api/admin/categories",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete2]
  },
  {
    routePath: "/api/admin/categories/:id",
    mountPath: "/api/admin/categories",
    method: "PUT",
    middlewares: [],
    modules: [onRequestPut]
  },
  {
    routePath: "/api/admin/orders/:id",
    mountPath: "/api/admin/orders",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/api/admin/products/:id",
    mountPath: "/api/admin/products",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete3]
  },
  {
    routePath: "/api/admin/products/:id",
    mountPath: "/api/admin/products",
    method: "PUT",
    middlewares: [],
    modules: [onRequestPut2]
  },
  {
    routePath: "/api/admin/accounts",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/api/admin/accounts",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost7]
  },
  {
    routePath: "/api/admin/bkash-test",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost8]
  },
  {
    routePath: "/api/admin/categories",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  },
  {
    routePath: "/api/admin/categories",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost9]
  },
  {
    routePath: "/api/admin/content",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet7]
  },
  {
    routePath: "/api/admin/content",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost10]
  },
  {
    routePath: "/api/admin/coupons",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet8]
  },
  {
    routePath: "/api/admin/coupons",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost11]
  },
  {
    routePath: "/api/admin/courier",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet9]
  },
  {
    routePath: "/api/admin/courier",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost12]
  },
  {
    routePath: "/api/admin/courier-test",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost13]
  },
  {
    routePath: "/api/admin/customers",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet10]
  },
  {
    routePath: "/api/admin/font",
    mountPath: "/api/admin",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete4]
  },
  {
    routePath: "/api/admin/font",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost14]
  },
  {
    routePath: "/api/admin/license",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet11]
  },
  {
    routePath: "/api/admin/login",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost15]
  },
  {
    routePath: "/api/admin/logo",
    mountPath: "/api/admin",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete5]
  },
  {
    routePath: "/api/admin/logo",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost16]
  },
  {
    routePath: "/api/admin/logout",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost17]
  },
  {
    routePath: "/api/admin/me",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet12]
  },
  {
    routePath: "/api/admin/media",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost18]
  },
  {
    routePath: "/api/admin/nagad-test",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost19]
  },
  {
    routePath: "/api/admin/orders",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet13]
  },
  {
    routePath: "/api/admin/product-reviews",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet14]
  },
  {
    routePath: "/api/admin/product-reviews",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost20]
  },
  {
    routePath: "/api/admin/products",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/api/admin/products",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost6]
  },
  {
    routePath: "/api/admin/settings",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet15]
  },
  {
    routePath: "/api/admin/settings",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost21]
  },
  {
    routePath: "/api/admin/stats",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet16]
  },
  {
    routePath: "/api/admin/tickets",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet17]
  },
  {
    routePath: "/api/admin/tickets",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost22]
  },
  {
    routePath: "/api/customer/addresses",
    mountPath: "/api/customer",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet18]
  },
  {
    routePath: "/api/customer/addresses",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost23]
  },
  {
    routePath: "/api/customer/coupons",
    mountPath: "/api/customer",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet19]
  },
  {
    routePath: "/api/customer/delete",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost24]
  },
  {
    routePath: "/api/customer/login",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost25]
  },
  {
    routePath: "/api/customer/logout",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost26]
  },
  {
    routePath: "/api/customer/me",
    mountPath: "/api/customer",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet20]
  },
  {
    routePath: "/api/customer/password",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost27]
  },
  {
    routePath: "/api/customer/profile",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost28]
  },
  {
    routePath: "/api/customer/register",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost29]
  },
  {
    routePath: "/api/customer/reviews",
    mountPath: "/api/customer",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet21]
  },
  {
    routePath: "/api/customer/reviews",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost30]
  },
  {
    routePath: "/api/customer/tickets",
    mountPath: "/api/customer",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet22]
  },
  {
    routePath: "/api/customer/tickets",
    mountPath: "/api/customer",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost31]
  },
  {
    routePath: "/api/orders/coupon",
    mountPath: "/api/orders",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost32]
  },
  {
    routePath: "/api/orders/track",
    mountPath: "/api/orders",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost33]
  },
  {
    routePath: "/api/media/:id",
    mountPath: "/api/media",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet23]
  },
  {
    routePath: "/api/font",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet24]
  },
  {
    routePath: "/api/logo",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet25]
  },
  {
    routePath: "/api/orders",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/api/product-video",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet26]
  },
  {
    routePath: "/api/products",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/reviews",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet27]
  },
  {
    routePath: "/api/setup",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet28]
  },
  {
    routePath: "/api/setup",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost34]
  },
  {
    routePath: "/api/site-config",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet29]
  },
  {
    routePath: "/robots.txt",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet30]
  },
  {
    routePath: "/sitemap.xml",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet31]
  },
  {
    routePath: "/",
    mountPath: "/",
    method: "",
    middlewares: [onRequest],
    modules: []
  }
];

// ../node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
