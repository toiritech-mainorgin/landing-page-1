/* ============================================================
   খাঁটি গুড় — ল্যান্ডিং পেজ ফ্রন্টএন্ড
   NOTE: এই CONFIG হলো বিল্ট-ইন ফলব্যাক। ব্যাকএন্ড থাকলে পেজ লোডে
   /api/data থেকে আসা ডেটা দিয়ে CONFIG রিপ্লেস হয় (boot দেখুন) —
   API ব্যর্থ হলে এই ডেটাতেই সাইট চলবে, কখনো ভাঙবে না।
   ============================================================ */
/* ---------- থিম (অ্যাডমিন থিম স্টুডিও থেকে) ----------
   site-config-এর theme অনুযায়ী সব রঙের ভ্যারিয়েবল বসে — brand/accent-এর
   পাশাপাশি bg/surface/surface2/text/muted/border-ও, তাই ব্যাকএন্ড থেকে
   ব্যাকগ্রাউন্ডসহ পুরো সাইটের রঙ বদলায়। পুরনো থিমে নতুন ফিল্ড না থাকলে
   GUR_THEME_DEFAULTS (চারকোল-গোল্ড) fallback — পুরনো সেভ করা থিম ভাঙে না।
   --on-brand: brand রঙের ওপরের লেখার রঙ — হালকা brand-এ গাঢ় লেখা,
   গাঢ় brand-এ সাদা লেখা (luminance দেখে নিজে ঠিক হয়)।
   আগের ভিজিটের থিম localStorage 'cs-theme'-তে ক্যাশ থাকে — স্ক্রিপ্টের
   শুরুতেই প্রয়োগ হয়, যাতে পুরনো রঙের ফ্ল্যাশ না দেখায়। */
const GUR_THEME_DEFAULTS = { bg: '#131211', surface: '#1A1815', surface2: '#221D10', text: '#ECE5D3', muted: '#B9AD8D', border: '#3A3319' };
function gurOnColor(hex) {
  const n = parseInt(String(hex || '').replace('#', ''), 16);
  if (isNaN(n)) return '#171307';
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? '#171307' : '#FFFFFF';
}
function applyGurTheme(t) {
  if (!t || !t.brand) return;
  const r = document.documentElement.style;
  r.setProperty('--brand', t.brand);
  r.setProperty('--brand-d', t.dark || t.brand);
  r.setProperty('--accent', t.accent || t.brand);
  if (t.soft) r.setProperty('--soft', t.soft);
  for (const k of Object.keys(GUR_THEME_DEFAULTS)) r.setProperty('--' + k, t[k] || GUR_THEME_DEFAULTS[k]);
  r.setProperty('--on-brand', gurOnColor(t.brand));
  r.setProperty('--on-accent', gurOnColor(t.accent || t.brand));
  // হেডের ক্যানভাস-গার্ড (html-এর ইনলাইন ব্যাকগ্রাউন্ড) তোলো — এখন থেকে ক্যানভাস থিমযুক্ত body থেকেই রঙ পাবে
  r.removeProperty('background');
  try { localStorage.setItem('cs-theme', JSON.stringify(t)); } catch (e) {}
}
try { const ct = JSON.parse(localStorage.getItem('cs-theme') || 'null'); if (ct && ct.brand) applyGurTheme(ct); } catch (e) {}

let CONFIG = {
  deliveryInside: 60, deliveryOutside: 120,
  payNumbers: { bkash: '01XXX-XXXXXX', nagad: '01XXX-XXXXXX' }, // সেটিংস থেকে সেলারের নম্বর বসবে
  payMethods: { cod: true, bkash: true, nagad: true },
  bkashGateway: false, nagadGateway: false,
  products: [
    { id: 'patali',   name: 'পাটালি গুড়',   desc: 'গোল, ঘন পাটালি — পিঠা-পায়েসের প্রাণ।',        pricePerKg: 500, perKg: true, unitLabel: 'কেজি', img: '/img/gur3.jpg',     pos: 'right center',
      details: ['১০০% খেজুরের রস থেকে তৈরি — চিনি, রং ও কেমিক্যাল ছাড়া', 'স্বাস্থ্যসম্মত ফয়েল প্যাকে প্যাক করা, প্রতিটি পাটালি আলাদা', 'পিঠা, পায়েস, মিষ্টি কিংবা সরাসরি খাওয়ার জন্য', 'সংরক্ষণ: শুকনো ও ঠান্ডা জায়গায় রাখলে কয়েক মাস ভালো থাকে'] },
    { id: 'danadar',  name: 'দানাদার গুড়',  desc: 'নলেন দানাদার — চা ও শরবতের জন্য সেরা।',       pricePerKg: 480, perKg: true, unitLabel: 'কেজি', img: '/img/gur2-bowl.jpg', pos: 'center',
      details: ['নলেন রসের খাঁটি দানাদার — চিনি ও ভেজালমুক্ত', 'চা, কফি ও শরবতে চিনির সেরা বিকল্প', 'দুধ-ভাত ও পায়েসে দারুণ মানিয়ে যায়', 'সংরক্ষণ: বায়ুরোধী বোয়ামে রাখুন'] },
    { id: 'jhola',    name: 'ঝোলা গুড়',     desc: 'চকচকে ঘন নলেন ঝোলা — পিঠা ও ডেজার্টের সঙ্গী।', pricePerKg: 480, perKg: true, unitLabel: 'কেজি', img: '/img/gur4.jpg',     pos: 'center',
      details: ['শীতের নতুন রসের ঘন নলেন ঝোলা গুড়', 'চিতই, ভাপা ও পাটিসাপটা পিঠার অবিচ্ছেদ্য সঙ্গী', 'গরম রুটি, পরোটা ও মুড়ির সাথেও জমে', 'সংরক্ষণ: ফ্রিজে রাখলে দীর্ঘদিন ভালো থাকে'] },
    { id: 'chocolate',name: 'চকলেট গুড়',    desc: 'প্রিমিয়াম বিজ চকলেট গুড় — সরাসরি খাওয়ার মজাই আলাদা।', pricePerKg: 600, perKg: true, unitLabel: 'কেজি', img: '/img/gur3.jpg', pos: 'left center',
      details: ['প্রিমিয়াম বিজ (চকলেট) গুড় — ঘন ও গাঢ় স্বাদের', 'সরাসরি স্ন্যাকস হিসেবে খাওয়ার জন্য সেরা', 'দুধ, রুটি বা পিঠার সাথে মানানসই', 'সংরক্ষণ: শুকনো জায়গায়, ঢাকনা বন্ধ করে রাখুন'] },
  ],
  packages: [
    { id: 'family', name: 'ফ্যামিলি কম্বো',    contents: 'পাটালি ১ কেজি + ঝোলা ১ কেজি',          kg: 2, price: 900,  oldPrice: 980,  badge: '',              desc: 'ছোট পরিবারের শীতের সেরা জুটি — পিঠা আর পায়েস দুটোই কভার।', items: [{ id: 'patali', kg: 1 }, { id: 'jhola', kg: 1 }] },
    { id: 'mega',   name: 'মেগা সেভার প্যাক',  contents: 'পাটালি ২ কেজি + দানাদার ১ কেজি',       kg: 3, price: 1350, oldPrice: 1480, badge: 'সবচেয়ে জনপ্রিয়', desc: 'পুরো শীতের স্টক এক প্যাকে — কেজিপ্রতি সবচেয়ে সাশ্রয়ী।', items: [{ id: 'patali', kg: 2 }, { id: 'danadar', kg: 1 }] },
    { id: 'gift',   name: 'রয়্যাল গিফট প্যাক', contents: 'চার ধরনের গুড় ১ কেজি করে, প্রিমিয়াম গিফট বক্সে', kg: 4, price: 1900, oldPrice: 2060, badge: '', desc: 'পাটালি, দানাদার, ঝোলা ও চকলেট গুড় — প্রিয়জনের জন্য রাজকীয় উপহার।', items: [{ id: 'patali', kg: 1 }, { id: 'danadar', kg: 1 }, { id: 'jhola', kg: 1 }, { id: 'chocolate', kg: 1 }] },
  ],
  reviews: [ // ডেমো রিভিউ — ব্যাকএন্ড ধাপে আসল ক্রেতার ছবি ও মতামত বসবে
    { name: 'তানিয়া',      city: 'ঢাকা',    img: '/img/customers/c1.jpg', text: 'উপহার হিসেবে পাঠিয়েছিলাম শ্বশুরবাড়িতে — সবাই জিজ্ঞেস করেছে কোথা থেকে নিলাম।' },
    { name: 'মাহমুদ',       city: 'রাজশাহী', img: '/img/customers/c2.jpg', text: 'প্যাকেজিংটাই এত সুন্দর, খুলতেই গুড়ের ঘ্রাণ। স্বাদ তো আছেই।' },
    { name: 'রুমা আক্তার',  city: 'চট্টগ্রাম', img: '/img/customers/c3.jpg', text: 'গিফট প্যাকটা খুলেই সবাই মুগ্ধ — বক্স, প্যাকেজিং, সবকিছুই একদম প্রিমিয়াম।' },
    { name: 'সাকিব হাসান',  city: 'সিলেট',   img: '/img/customers/c4.jpg', text: 'ঝোলা গুড় দিয়ে ভাপা পিঠা বানিয়েছি — একদম ছোটবেলার সেই স্বাদ ফিরে এলো।' },
  ],
  faqs: [ // index.html-এর হুবহু ফলব্যাক — ব্যাকএন্ড থাকলে API থেকে আসবে
    { q: 'গুড় কতদিন সংরক্ষণ করা যায়?', a: 'শুকনো ও ঠান্ডা জায়গায় রাখলে পাটালি গুড় কয়েক মাস ভালো থাকে। ঝোলা গুড় ফ্রিজে রাখলে আরও দীর্ঘদিন সংরক্ষণ করা যায়।' },
    { q: 'ডেলিভারি কতদিনে পাব?', a: 'সারাদেশে সাধারণত ২–৪ দিনে পৌঁছে যায়। অর্ডারের পর আমরা কল করে কনফার্ম করি।' },
    { q: 'পছন্দ না হলে?', a: 'ডেলিভারি ম্যানের সামনে টেস্ট করে পছন্দ না হলে পেমেন্ট করতে হবে না — গুড় ফেরত নিয়ে যাওয়া হবে।' },
    { q: 'পেমেন্ট কীভাবে করব?', a: 'ক্যাশ অন ডেলিভারিতে পণ্য হাতে পেয়ে টাকা দিতে পারবেন। চাইলে বিকাশ বা নগদে Send Money করেও অর্ডার করা যায়।' },
  ],
};

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const bn = n => '৳' + Math.round(n).toLocaleString('bn-BD');
const bnNum = n => Math.round(n).toLocaleString('bn-BD');
const prod = id => CONFIG.products.find(p => p.id === id);
const pack = id => CONFIG.packages.find(p => p.id === id);

/* ---------- state ---------- */
const selKg = {}; CONFIG.products.forEach(p => selKg[p.id] = 1);
const selVars = {}; // প্রোডাক্ট অনুযায়ী বেছে নেওয়া ভেরিয়েন্ট {গ্রুপের নাম: মান}
const defVars = p => { const o = {}; (p.variants || []).forEach(g => { if (g.values && g.values.length) o[g.name] = g.values[0]; }); return o; };
const varsOf = id => { const p = prod(id); if (!p) return {}; return selVars[id] || defVars(p); };
const varsKey = v => { if (!v || typeof v !== 'object') return ''; return Object.keys(v).sort().map(k => k + '=' + v[k]).join('|'); };
const varsText = v => (v && Object.keys(v).length) ? Object.keys(v).map(k => k + ': ' + v[k]).join(' • ') : '';
let cart = [];
try { cart = JSON.parse(localStorage.getItem('khati-gur-cart') || '[]'); } catch (e) { cart = []; }
let orderList = []; // যা অর্ডার হবে: {kind:'product',id,kg} | {kind:'package',id,qty}

const itemPrice = it => it.kind === 'product' ? prod(it.id).pricePerKg * it.kg : pack(it.id).price * it.qty;
const itemLabel = it => it.kind === 'product'
  ? `${prod(it.id).name} <small>(${bnNum(it.kg)} কেজি × ${bn(prod(it.id).pricePerKg)})</small>${varsText(it.vars) ? `<br><small>${varsText(it.vars)}</small>` : ''}`
  : `${pack(it.id).name} <small>(${bnNum(pack(it.id).kg)} কেজি প্যাক × ${bnNum(it.qty)})</small>`;
const listTotal = list => list.reduce((s, it) => s + itemPrice(it), 0);
let coZone = 'inside'; // ডেলিভারি জোন — জেলা থেকে অটো (ঢাকা = ভিতরে, বাকি = বাইরে); চার্জ সব অর্ডারে একই নিয়মে
const deliveryFor = list => !list.length ? 0 : (coZone === 'inside' ? CONFIG.deliveryInside : CONFIG.deliveryOutside);

/* ---------- কুপন — চেকআউটের একই নিয়ম: সার্ভার যাচাই (/api/orders/coupon), ছাড় সাবটোটালের ওপর ---------- */
let appliedCoupon = { code: '', type: 'percent', value: 0, percent: 0 };
const couponDiscountFor = sub => {
  if (!appliedCoupon.code || !sub) return 0;
  if (appliedCoupon.type === 'fixed') return Math.min(appliedCoupon.value || 0, sub);
  if (!appliedCoupon.percent) return 0;
  return Math.round((sub * appliedCoupon.percent) / 100);
};

/* ---------- render: products ---------- */
function renderProducts() {
  $('#productGrid').innerHTML = CONFIG.products.map(p => `
    <div class="card" data-id="${p.id}">
      <img src="${p.img}" style="object-position:${p.pos}" alt="${p.name}" data-view="${p.id}">
      <div class="cbody">
        <h3>${p.name}</h3>
        <div class="per">${bn(p.pricePerKg)}${p.unitLabel ? ` <span>/${p.unitLabel}</span>` : ''}</div>
        ${p.perKg ? `<div class="wlabel">ওজন (কেজি)</div>
        <div class="chips">${[1,2,3,4,5].map(k => `<button type="button" data-kg="${k}" class="${selKg[p.id]===k?'on':''}">${bnNum(k)}</button>`).join('')}</div>` : ''}
        <div class="total">মোট: <b data-total>${bn(p.pricePerKg * selKg[p.id])}</b></div>
        <button type="button" class="bnow" data-act="buy">Buy Now</button>
        <button type="button" class="bcart" data-act="add">Add to Cart</button>
        <div class="added" data-added></div>
        <button type="button" class="more-link" data-view="${p.id}">বিস্তারিত দেখুন →</button>
      </div>
    </div>`).join('');
}

/* ---------- render: packages ---------- */
function renderPackages() {
  $('#packageList').innerHTML = CONFIG.packages.map((p, i) => `
    <div class="pack ${p.badge ? 'hot' : 'alt'}">
      ${p.badge ? `<div class="tag">${p.badge}</div>` : ''}
      <h3>${p.name}</h3>
      <div class="w">${bnNum(p.kg)} কেজি — ${p.contents}</div>
      <div class="price"><s>${bn(p.oldPrice)}</s>${bn(p.price)}</div>
      <p>${p.desc}</p>
      <button type="button" data-pack="${p.id}">প্যাকেজটি অর্ডার করুন</button>
    </div>`).join('');
}

/* ---------- cart ---------- */
function saveCart() { localStorage.setItem('khati-gur-cart', JSON.stringify(cart)); }
function cartCount() { return cart.length; }

function renderCartUI() {
  const n = cartCount(), total = listTotal(cart);
  $('#fcItems').textContent = bnNum(n) + 'টি পণ্য';
  $('#fcTotal').textContent = bn(total);
  renderDrawer();
  renderSuggest();
  // ফর্মের অর্ডার-সারাংশ সবসময় কার্টের আয়না — Add to Cart পথেও যেন ফর্মে আইটেম পৌঁছায়
  orderList = cart.map(it => ({ ...it }));
  renderSummary();
}

function renderDrawer() {
  const box = $('#drawerItems');
  if (!cart.length) {
    box.innerHTML = '<div class="drawer-empty">আপনার কার্ট খালি।<br>পছন্দের গুড় Add to Cart করুন।</div>';
  } else {
    box.innerHTML = cart.map((it, i) => `
      <div class="d-item">
        <h4>${it.kind === 'product' ? prod(it.id).name : pack(it.id).name}</h4>
        <div class="d-sub">${it.kind === 'product' ? bn(prod(it.id).pricePerKg) + (prod(it.id).unitLabel ? ' /' + prod(it.id).unitLabel : '') : bnNum(pack(it.id).kg) + ' কেজির প্যাকেজ'}</div>
        ${it.kind === 'product' && varsText(it.vars) ? `<div class="d-sub">${varsText(it.vars)}</div>` : ''}
        <div class="d-row">
          <div class="kg-ctl">
            <button type="button" data-delta="-1" data-idx="${i}">−</button>
            <span>${it.kind === 'product' ? bnNum(it.kg) + ' কেজি' : bnNum(it.qty) + 'টি'}</span>
            <button type="button" data-delta="1" data-idx="${i}">+</button>
          </div>
          <div class="d-price">${bn(itemPrice(it))}</div>
        </div>
        <button type="button" class="d-rm" data-rm="${i}">সরিয়ে দিন</button>
      </div>`).join('');
  }
  const t = listTotal(cart), d = deliveryFor(cart);
  $('#drawerTotal').innerHTML = cart.length
    ? `<span>সর্বমোট (ডেলিভারি ${bn(d)})</span><b>${bn(t + d)}</b>` : '<span>সর্বমোট</span><b>৳০</b>';
}

/* ---------- cart drawer: combo suggestions (শুধু প্যাকেজ, ম্যাচিং স্কোর অনুযায়ী) ---------- */
let dsIdx = 0;
const dsVisible = () => window.innerWidth >= 900 ? 2 : 1;
function renderSuggest() {
  const area = $('#drawerSuggest'), track = $('#dsTrack');
  if (!area || !track) return;
  const packs = CONFIG.packages || [];
  if (!packs.length) { area.hidden = true; return; }
  const cartProdIds = new Set(cart.filter(it => it.kind === 'product').map(it => it.id));
  const scored = packs.map((p, i) => ({
    p, i,
    score: (Array.isArray(p.items) ? p.items : []).reduce((s, x) => s + (cartProdIds.has(x.id) ? 1 : 0), 0),
  }));
  scored.sort((a, b) => b.score - a.score || a.i - b.i); // ম্যাচ বেশি আগে; সমান হলে ডিফল্ট অর্ডার
  track.innerHTML = scored.map(({ p }) => `
    <div class="ds-card"><div class="ds-in">
      <h5>${p.name}</h5>
      <div class="ds-contents">${bnNum(p.kg)} কেজি — ${p.contents}</div>
      <div class="ds-price">${p.oldPrice > p.price ? `<s>${bn(p.oldPrice)}</s>` : ''}${bn(p.price)}</div>
      <button type="button" class="ds-add" data-add-pack="${p.id}">যোগ করুন</button>
    </div></div>`).join('');
  area.hidden = false;
  goSuggest(0);
}
function goSuggest(i) {
  const track = $('#dsTrack');
  const n = track ? track.children.length : 0;
  const vis = dsVisible();
  const max = Math.max(0, n - vis);
  dsIdx = Math.min(Math.max(0, i), max);
  if (track) track.style.transform = `translateX(-${dsIdx * (100 / vis)}%)`;
  const prev = $('#dsPrev'), next = $('#dsNext');
  if (prev) prev.disabled = dsIdx <= 0;
  if (next) next.disabled = dsIdx >= max;
}
function addPackToCart(id) {
  const found = cart.find(it => it.kind === 'package' && it.id === id);
  if (found) found.qty = Math.min(10, found.qty + 1);
  else cart.push({ kind: 'package', id, qty: 1 });
  saveCart(); renderCartUI();
}

function addToCart(id, silent) {
  const vars = varsOf(id), vk = varsKey(vars);
  const found = cart.find(it => it.kind === 'product' && it.id === id && varsKey(it.vars) === vk);
  if (found) found.kg = selKg[id]; else cart.push({ kind: 'product', id, kg: selKg[id], vars });
  saveCart(); renderCartUI();
  if (!silent) {
    const el = document.querySelector(`.card[data-id="${id}"] [data-added]`);
    if (el) { el.textContent = '✓ কার্টে যোগ হয়েছে'; setTimeout(() => el.textContent = '', 1800); }
  }
}

function setOrder(list, scroll) {
  orderList = list.map(it => ({ ...it }));
  renderSummary();
  if (scroll) document.querySelector('#order').scrollIntoView({ behavior: 'smooth' });
}

/* ---------- order summary: ফর্মের ভিতরের বক্স + সাবমিট বাটনের মোট (ড্রয়ার/সার্ভারের একই হিসাব) ---------- */
function renderSummary() {
  const sub = listTotal(orderList), del = deliveryFor(orderList), disc = couponDiscountFor(sub);
  const grand = sub - disc + del;
  $('#submitBtn').textContent = orderList.length ? `অর্ডার সম্পন্ন করুন — মোট ${bn(grand)}` : 'অর্ডার সম্পন্ন করুন';
  const box = $('#formSummary');
  if (!box) return;
  if (!orderList.length) { box.innerHTML = '<p style="margin:0;color:var(--muted)">এখনো কিছু যোগ হয়নি — ওপরে থেকে পণ্য বা প্যাকেজ বেছে নিন।</p>'; return; }
  const row = (l, v, bold) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;${bold ? 'font-weight:700;border-top:1px dashed var(--border);margin-top:5px;padding-top:8px' : ''}"><span>${l}</span><span>${v}</span></div>`;
  box.innerHTML =
    orderList.map(it => row(itemLabel(it), bn(itemPrice(it)))).join('') +
    row('মোট', bn(sub)) +
    (disc > 0 ? row(`কুপন ছাড় (${appliedCoupon.code})`, '−' + bn(disc)) : '') +
    row(`ডেলিভারি চার্জ (${coZone === 'inside' ? 'ঢাকার ভিতরে' : 'ঢাকার বাইরে'})`, bn(del)) +
    row('সর্বমোট', bn(grand), true);
}

/* ---------- কুপন প্রয়োগ (হোমপেজ ফর্ম) — চেকআউটের একই এন্ডপয়েন্ট ও নিয়ম ---------- */
function setCouponMsg(text, kind) {
  const m = $('#couponMsg');
  if (!m) return;
  m.hidden = !text;
  m.textContent = text || '';
  m.style.color = kind === 'ok' ? '#9CCC65' : kind === 'err' ? '#e07a6a' : 'var(--muted)';
}
const cpApplyBtn = $('#couponApplyBtn');
if (cpApplyBtn) cpApplyBtn.addEventListener('click', async () => {
  const code = $('#fCoupon').value.trim().toUpperCase();
  if (!code) return setCouponMsg('আগে কুপন কোড লিখুন।', 'err');
  if (!orderList.length) return setCouponMsg('আগে একটি প্রোডাক্ট বা প্যাকেজ বেছে নিন।', 'err');
  setCouponMsg('যাচাই করা হচ্ছে...', 'mut');
  try {
    const r = await fetch('/api/orders/coupon', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, subtotal: listTotal(orderList) }),
    });
    const res = await r.json().catch(() => ({}));
    if (r.ok && res.ok) {
      appliedCoupon = { code, type: res.type || 'percent', value: res.value || 0, percent: res.percent || 0 };
      setCouponMsg(`কুপন প্রয়োগ হয়েছে — ${bn(res.discount != null ? res.discount : couponDiscountFor(listTotal(orderList)))} ছাড় পেয়েছেন।`, 'ok');
    } else {
      appliedCoupon = { code: '', type: 'percent', value: 0, percent: 0 };
      setCouponMsg('এই কুপন কোডটি সঠিক নয়।', 'err');
    }
  } catch (e) {
    setCouponMsg('কুপন যাচাই করা যায়নি — আবার চেষ্টা করুন।', 'err');
  }
  renderSummary();
});
const cpInput = $('#fCoupon');
if (cpInput) cpInput.addEventListener('input', () => {
  // কোড বদলালে/মুছলে আগের ছাড় বাতিল — হিসাব আগের অবস্থায় ফেরে
  if (appliedCoupon.code && cpInput.value.trim().toUpperCase() !== appliedCoupon.code) {
    appliedCoupon = { code: '', type: 'percent', value: 0, percent: 0 };
    setCouponMsg('', 'mut');
    renderSummary();
  }
});

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const view = e.target.closest('[data-view]');
  if (view) { openModal(view.dataset.view); return; }
  const chip = e.target.closest('.card .chips button');
  if (chip) {
    const card = chip.closest('.card'), id = card.dataset.id;
    selKg[id] = +chip.dataset.kg;
    card.querySelectorAll('.chips button').forEach(b => b.classList.toggle('on', b === chip));
    card.querySelector('[data-total]').textContent = bn(prod(id).pricePerKg * selKg[id]);
    return;
  }
  const actBtn = e.target.closest('[data-act]');
  if (actBtn) {
    const id = actBtn.closest('.card').dataset.id;
    if (actBtn.dataset.act === 'add') addToCart(id);
    else setOrder([{ kind: 'product', id, kg: selKg[id] }], true);
    return;
  }
  const packBtn = e.target.closest('[data-pack]');
  if (packBtn) { setOrder([{ kind: 'package', id: packBtn.dataset.pack, qty: 1 }], true); return; }

  const addPack = e.target.closest('[data-add-pack]');
  if (addPack) { addPackToCart(addPack.dataset.addPack); return; }

  const delta = e.target.closest('[data-delta]');
  if (delta) {
    const it = cart[+delta.dataset.idx], d = +delta.dataset.delta;
    if (it.kind === 'product') it.kg = Math.min(30, Math.max(1, it.kg + d));
    else it.qty = Math.min(10, Math.max(1, it.qty + d));
    saveCart(); renderCartUI(); return;
  }
  const rm = e.target.closest('[data-rm]');
  if (rm) { cart.splice(+rm.dataset.rm, 1); saveCart(); renderCartUI(); return; }
});

const openDrawer = () => { $('#cartDrawer').hidden = false; $('#drawerOverlay').hidden = false; $('#floatCart').classList.add('away'); };
const closeDrawer = () => { $('#cartDrawer').hidden = true; $('#drawerOverlay').hidden = true; $('#floatCart').classList.remove('away'); };
$('#floatCart').addEventListener('click', openDrawer);
$('#drawerClose').addEventListener('click', closeDrawer);
$('#drawerOverlay').addEventListener('click', closeDrawer);
$('#drawerCheckout').addEventListener('click', () => { if (cart.length) { setOrder(cart, true); closeDrawer(); } });
$('#dsPrev').addEventListener('click', () => goSuggest(dsIdx - 1));
$('#dsNext').addEventListener('click', () => goSuggest(dsIdx + 1));
window.addEventListener('resize', () => goSuggest(dsIdx));

/* ---------- product quick-view modal ---------- */
let modalId = null, modalKg = 1, modalVars = {};
function renderModalVars() {
  const box = $('#mVariants'); if (!box) return;
  const p = prod(modalId); const groups = (p && p.variants) || [];
  box.innerHTML = groups.map((g, gi) => `
    <div class="wlabel">${g.name}</div>
    <div class="chips">${g.values.map(v => `<button type="button" data-vg="${gi}" data-vv="${v}" class="${modalVars[g.name]===v?'on':''}">${v}</button>`).join('')}</div>`).join('');
}
function renderModalChips() {
  $('#mChips').innerHTML = prod(modalId).perKg ? [1,2,3,4,5].map(k => `<button type="button" data-mkg="${k}" class="${modalKg===k?'on':''}">${bnNum(k)}</button>`).join('') : '';
  $('#mTotal').textContent = bn(prod(modalId).pricePerKg * modalKg);
}
function openModal(id) {
  modalId = id; modalKg = selKg[id] || 1;
  const p = prod(id);
  const img = $('#mImg'); img.src = p.img; img.style.objectPosition = p.pos; img.alt = p.name;
  $('#mName').textContent = p.name;
  $('#mDesc').textContent = p.desc;
  $('#mDetails').innerHTML = p.details.map(d => `<li>${d}</li>`).join('');
  $('#mPer').innerHTML = `${bn(p.pricePerKg)}${p.unitLabel ? ` <span>/${p.unitLabel}</span>` : ''}`;
  modalVars = { ...defVars(p) };
  renderModalVars();
  renderModalChips();
  const ov = $('#modalOverlay');
  ov.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('show')));
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  const ov = $('#modalOverlay');
  ov.classList.remove('show');
  document.body.style.overflow = '';
  setTimeout(() => { ov.hidden = true; }, 300);
}
$('#modalClose').addEventListener('click', closeModal);
$('#modalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeInfo(); closeDrawer(); } });

/* ---------- info modal (যোগাযোগ / আমাদের সম্পর্কে) ---------- */
function openInfo() {
  const ov = $('#infoOverlay');
  ov.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('show')));
  document.body.style.overflow = 'hidden';
}
function closeInfo() {
  const ov = $('#infoOverlay');
  if (ov.hidden) return;
  ov.classList.remove('show');
  document.body.style.overflow = '';
  setTimeout(() => { ov.hidden = true; }, 300);
}
document.querySelectorAll('[data-info]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openInfo(); }));
$('#infoClose').addEventListener('click', closeInfo);
$('#infoOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeInfo(); });
$('#mChips').addEventListener('click', e => {
  const b = e.target.closest('[data-mkg]'); if (!b) return;
  modalKg = +b.dataset.mkg; renderModalChips();
});
$('#mVariants').addEventListener('click', e => {
  const b = e.target.closest('[data-vv]'); if (!b) return;
  const g = (prod(modalId).variants || [])[+b.dataset.vg]; if (!g) return;
  modalVars[g.name] = b.dataset.vv; renderModalVars();
});
$('#mAdd').addEventListener('click', () => { selKg[modalId] = modalKg; selVars[modalId] = { ...modalVars }; syncCard(modalId); addToCart(modalId, true); closeModal(); openDrawer(); });
$('#mBuy').addEventListener('click', () => { selKg[modalId] = modalKg; syncCard(modalId); setOrder([{ kind: 'product', id: modalId, kg: modalKg, vars: { ...modalVars } }], true); closeModal(); });
function syncCard(id) {
  const card = document.querySelector(`.card[data-id="${id}"]`);
  if (!card) return;
  card.querySelectorAll('.chips button').forEach(b => b.classList.toggle('on', +b.dataset.kg === selKg[id]));
  card.querySelector('[data-total]').textContent = bn(prod(id).pricePerKg * selKg[id]);
}

/* ---------- জেলা / থানা (সার্চযোগ্য কম্বোবক্স) ---------- */
function initAreas() {
  const dBox = $('#fDistrictBox'), tBox = $('#fThanaBox');
  if (!window.BD_AREAS || !window.AreaCombo || !dBox || !tBox) return;
  const thanaCombo = AreaCombo(tBox, { placeholder: 'আগে জেলা বেছে নিন', emptyText: 'কোনো থানা পাওয়া যায়নি' });
  const districtCombo = AreaCombo(dBox, {
    placeholder: 'জেলা বেছে নিন', emptyText: 'কোনো জেলা পাওয়া যায়নি',
    onPick: d => {
      coZone = d === 'ঢাকা' ? 'inside' : 'outside';
      renderSummary(); renderCartUI();
      const list = window.BD_AREAS[d] || [];
      thanaCombo.setValue('');
      thanaCombo.setOptions(list);
      thanaCombo.setPlaceholder(list.length ? 'থানা বেছে নিন' : 'আগে জেলা বেছে নিন');
      thanaCombo.setDisabled(!list.length);
    },
  });
  districtCombo.setOptions(Object.keys(window.BD_AREAS));
  thanaCombo.setDisabled(true);
}

/* ---------- পেমেন্ট মেথড ---------- */
let payMethod = 'cod';
function initPayment() {
  document.querySelectorAll('.payopt').forEach(el => {
    el.addEventListener('click', () => {
      document.querySelectorAll('.payopt').forEach(x => x.classList.toggle('on', x === el));
      payMethod = el.dataset.method;
      const isWallet = payMethod === 'bkash' || payMethod === 'nagad';
      const viaGateway = (payMethod === 'bkash' && CONFIG.bkashGateway) || (payMethod === 'nagad' && CONFIG.nagadGateway);
      $('#payFields').hidden = !isWallet || viaGateway;
      if (isWallet && !viaGateway) $('#payNumber').textContent = CONFIG.payNumbers[payMethod];
    });
  });
  $('#copyNumBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(CONFIG.payNumbers[payMethod].replace(/-/g, '')); $('#copyNumBtn').textContent = 'কপি হয়েছে ✓'; }
    catch (e) { $('#copyNumBtn').textContent = 'আবার চেষ্টা করুন'; }
    setTimeout(() => $('#copyNumBtn').textContent = 'কপি', 1600);
  });
}

/* ---------- পেমেন্ট মেথডের দৃশ্যমানতা (সেটিংস অনুযায়ী) ---------- */
function applyPayVisibility() {
  let firstVisible = null;
  document.querySelectorAll('.payopt').forEach(el => {
    const on = CONFIG.payMethods[el.dataset.method] !== false;
    el.style.display = on ? '' : 'none';
    if (on && !firstVisible) firstVisible = el;
  });
  const cur = document.querySelector('.payopt.on');
  if ((!cur || cur.style.display === 'none') && firstVisible) firstVisible.click();
}

/* ---------- Purchase tracking (browser) — সার্ভার CAPI-র সাথে একই event_id 'purchase_<orderNo>', প্রতি অর্ডারে ঠিক একবার ---------- */
function firePurchase(orderNo, total, list) {
  try {
    const v = (total === null || total === undefined || total === '') ? NaN : Number(total);
    if (!orderNo || !isFinite(v)) { console.warn('[track] Purchase skipped: missing order number or invalid total.'); return; }
    try {
      if (sessionStorage.getItem('pur_' + orderNo)) return;
      sessionStorage.setItem('pur_' + orderNo, '1');
    } catch (e) {}
    const contents = list.map(it => it.kind === 'package'
      ? { id: 'pkg:' + it.id, quantity: it.qty || 1, item_price: pack(it.id).price }
      : { id: it.id, quantity: it.kg || 1, item_price: prod(it.id).pricePerKg });
    const ids = contents.map(c => c.id);
    const numItems = contents.reduce((s, c) => s + c.quantity, 0);
    if (typeof window.fbq === 'function') window.fbq('track', 'Purchase', { content_ids: ids, contents: contents, num_items: numItems, content_type: 'product', value: v, currency: 'BDT' }, { eventID: 'purchase_' + orderNo });
    if (typeof window.gtag === 'function') window.gtag('event', 'purchase', { transaction_id: orderNo, currency: 'BDT', value: v, items: contents.map(c => ({ item_id: c.id, quantity: c.quantity, price: c.item_price })) });
    if (window.ttq && typeof window.ttq.track === 'function') window.ttq.track('CompletePayment', { content_id: ids[0] || '', content_type: 'product', value: v, currency: 'BDT' });
  } catch (e) { /* tracking never breaks shopping */ }
}

/* ---------- order submit (GB /api/orders) ---------- */

$('#orderForm').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#formErr');
  const name = $('#fName').value.trim(), phone = $('#fPhone').value.trim(), addr = $('#fAddr').value.trim();
  const district = $('#fDistrict').value, thana = $('#fThana').value;
  const fail = msg => { err.textContent = msg; err.hidden = false; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  if (!orderList.length) return fail('আগে একটি প্রোডাক্ট বা প্যাকেজ বেছে নিন।');
  if (name.length < 3) return fail('আপনার নামটি সঠিকভাবে লিখুন।');
  if (!/^01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ''))) return fail('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।');
  if (!district) return fail('আপনার জেলা বেছে নিন।');
  if (!thana) return fail('আপনার থানা / উপজেলা বেছে নিন।');
  if (addr.length < 8) return fail('ডেলিভারির সম্পূর্ণ ঠিকানা লিখুন।');
  const viaGateway = (payMethod === 'bkash' && CONFIG.bkashGateway) || (payMethod === 'nagad' && CONFIG.nagadGateway);
  if ((payMethod === 'bkash' || payMethod === 'nagad') && !viaGateway) {
    const sender = $('#fSender').value.trim(), trx = $('#fTrx').value.trim();
    if (!/^01[3-9]\d{8}$/.test(sender.replace(/[\s-]/g, ''))) return fail('যে নম্বর থেকে টাকা পাঠিয়েছেন, সেটি সঠিকভাবে দিন।');
    if (trx.length < 6) return fail('সঠিক ট্রান্সাকশন আইডি (TrxID) দিন।');
  }
  err.hidden = true;
  const sub0 = listTotal(orderList);
  let total = sub0 - couponDiscountFor(sub0) + deliveryFor(orderList);
  let orderNo = '';
  const btn = $('#submitBtn');
  btn.disabled = true; btn.textContent = 'অর্ডার পাঠানো হচ্ছে...';
  try {
    const r = await fetch('/api/orders', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name, phone, district, thana, address: addr, paymentMethod: payMethod, zone: coZone,
        couponCode: appliedCoupon.code || '',
        senderNo: $('#fSender').value.trim(), trxId: $('#fTrx').value.trim(),
        items: orderList.map(it => it.kind === 'package' ? { id: 'pkg:' + it.id, qty: it.qty } : { id: it.id, qty: it.kg, vars: it.vars || varsOf(it.id) }),
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) throw new Error(data.message || 'অর্ডার করা যায়নি — আবার চেষ্টা করুন।');
    orderNo = data.orderNo;
    if (Number.isFinite(data.total)) total = data.total;
    firePurchase(orderNo, total, orderList);
    // গেটওয়ে পেমেন্ট হলে পেমেন্ট পেজে রিডাইরেক্ট
    if (viaGateway) {
      const pr = await fetch('/api/payments/' + payMethod + '/create', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orderNo }),
      });
      const pd = await pr.json().catch(() => ({}));
      const payUrl = pd.bkashURL || pd.nagadURL || pd.url;
      if (pr.ok && pd.ok && payUrl) { location.href = payUrl; return; }
      // গেটওয়ে শুরু না হলে অর্ডার থাকল — সাকসেস স্ক্রিনে নোটসহ দেখাই
    }
  } catch (e2) {
    btn.disabled = false; renderSummary();
    return fail(e2.message || 'সার্ভারে সমস্যা হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন, অথবা WhatsApp-এ অর্ডার করুন।');
  }
  btn.disabled = false; renderSummary();
  const payLabel = payMethod === 'cod' ? 'ক্যাশ অন ডেলিভারি' : (payMethod === 'bkash' ? 'বিকাশ (Send Money)' : 'নগদ (Send Money)');
  $('#successText').innerHTML = `অর্ডার নম্বর: <b>${orderNo}</b> · সর্বমোট: <b>${bn(total)}</b><br>${orderList.map(it => itemLabel(it)).join('<br>')}<br>ডেলিভারি: ${thana}, ${district}<br>পেমেন্ট: ${payLabel}`;
  if (payMethod !== 'cod') document.querySelector('.success-note').textContent = 'আপনার পেমেন্টটি যাচাই করে আমরা কল করে অর্ডারটি কনফার্ম করব।';
  $('#orderForm').hidden = true;
  $('#orderSuccess').hidden = false;
  $('#orderSuccess').scrollIntoView({ behavior: 'smooth', block: 'center' });
  appliedCoupon = { code: '', type: 'percent', value: 0, percent: 0 };
  const ci = $('#fCoupon'); if (ci) ci.value = '';
  setCouponMsg('', 'mut');
  cart = []; orderList = []; saveCart(); renderCartUI();
});

/* ---------- reviews slider ---------- */
let revIdx = 0;
function renderReviews() {
  if (!CONFIG.reviews.length) { $('#revTrack').innerHTML = ''; $('#revDots').innerHTML = ''; return; }
  $('#revTrack').innerHTML = CONFIG.reviews.map(r => `
    <div class="s-card">
      ${r.img ? `<img class="s-photo" src="${r.img}" alt="${r.name}">` : ''}
      <div class="s-body">
        <div class="s-stars">${'★'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div>
        <p>“${r.text}”</p>
        <h4>${r.name}, ${r.city}</h4>
      </div>
    </div>`).join('');
  $('#revDots').innerHTML = CONFIG.reviews.map((_, i) => `<button type="button" data-dot="${i}" aria-label="রিভিউ ${bnNum(i + 1)}"></button>`).join('');
  goReview(0);
}
function goReview(i) {
  revIdx = (i + CONFIG.reviews.length) % CONFIG.reviews.length;
  $('#revTrack').style.transform = `translateX(-${revIdx * 100}%)`;
  document.querySelectorAll('#revDots button').forEach((d, j) => d.classList.toggle('on', j === revIdx));
}
$('#revPrev').addEventListener('click', () => goReview(revIdx - 1));
$('#revNext').addEventListener('click', () => goReview(revIdx + 1));
$('#revDots').addEventListener('click', e => { const d = e.target.closest('[data-dot]'); if (d) goReview(+d.dataset.dot); });
(() => { // swipe
  let x0 = null;
  const vp = document.querySelector('.s-viewport');
  vp.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  vp.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) goReview(revIdx + (dx < 0 ? 1 : -1));
    x0 = null;
  }, { passive: true });
})();

/* ---------- faq accordion ---------- */
function renderFaqs() {
  const box = $('#faqList');
  if (!box) return;
  box.innerHTML = (CONFIG.faqs || []).map(f => `
    <div class="faq-item"><button class="faq-q" type="button">${f.q}<span class="faq-chev">▾</span></button><div class="faq-a"><p>${f.a}</p></div></div>`).join('');
  box.querySelectorAll('.faq-q').forEach(btn => btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item'), wasOpen = item.classList.contains('open');
    box.querySelectorAll('.faq-item.open').forEach(it => it.classList.remove('open'));
    if (!wasOpen) item.classList.add('open');
  }));
}

/* ---------- hamburger menu ---------- */
const navMenu = $('#navMenu'), menuBtn = $('#menuBtn');
menuBtn.addEventListener('click', e => {
  e.stopPropagation();
  const open = navMenu.hidden;
  navMenu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
});
navMenu.addEventListener('click', e => { if (e.target.closest('a')) { navMenu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); } });
document.addEventListener('click', e => { if (!navMenu.hidden && !e.target.closest('.navbar')) { navMenu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); } });

/* ---------- backend: GB API (site-config / products / packages) ---------- */
function escHtml(v) { return String(v == null ? '' : v).replace(/</g, '&lt;'); }

function applyConfig(cfg) {
  if (!cfg) return;
  const setText = (id, v) => { const el = document.getElementById(id); if (el && v) el.textContent = v; };
  if (cfg.shopName) {
    setText('navLogo', cfg.shopName);
    setText('footLogo', cfg.shopName);
    setText('footCopy', `© ২০২৬ ${cfg.shopName} — সর্বস্বত্ব সংরক্ষিত · ক্যাশ অন ডেলিভারি · টেস্ট করে পেমেন্ট · সারাদেশে ডেলিভারি`);
    document.title = `${cfg.shopName} — খাঁটি খেজুরের গুড়ের রাজকীয় স্বাদ`;
  }
  if (cfg.heroTitle) {
    const h = $('#heroTitle');
    if (h) h.innerHTML = escHtml(cfg.heroTitle).replace(/\n/g, '<br>');
  }
  setText('heroSub', cfg.heroSub);
  setText('footAbout', cfg.aboutText);
  setText('infoAbout', cfg.aboutText);
  setText('footPhone', cfg.phoneDisplay); setText('infoPhone', cfg.phoneDisplay);
  setText('footEmail', cfg.email); setText('infoEmail', cfg.email);
  setText('footHours', cfg.hours); setText('infoHours', cfg.hours);
  setText('footAddr', cfg.address); setText('infoAddr', cfg.address);
  const td = $('#trustDelivery');
  if (td) td.textContent = `ঢাকায় ${bn(CONFIG.deliveryInside)} · বাইরে ${bn(CONFIG.deliveryOutside)}`;
  const pn = $('#packNote');
  if (pn) pn.textContent = `ডেলিভারি চার্জ — ঢাকার ভিতরে ${bn(CONFIG.deliveryInside)} · ঢাকার বাইরে ${bn(CONFIG.deliveryOutside)} · পেমেন্ট গুড় হাতে পেয়ে, টেস্ট করার পর`;
  // সেকশনের শিরোনাম
  setText('titleProducts', cfg.secTitleProducts);
  setText('titlePackages', cfg.secTitlePackages);
  setText('titleIdentify', cfg.secTitleIdentify);
  setText('titleReviews', cfg.secTitleReviews);
  setText('titleFaq', cfg.secTitleFaq);
  // সেকশন on/off
  const sec = cfg.sections || {};
  const secMap = { hero: 'sec-hero', trust: 'trustStrip', products: 'products', identify: 'sec-identify', packages: 'packages', reviews: 'sec-reviews', faq: 'sec-faq' };
  Object.keys(secMap).forEach(k => {
    const el = document.getElementById(secMap[k]);
    if (el && sec[k] === false) el.hidden = true;
  });
  // ট্রাস্ট আইটেম
  if (Array.isArray(cfg.trustItems) && cfg.trustItems.length) {
    const box = $('#trustStrip');
    if (box) box.innerHTML = cfg.trustItems.map(t => `<div><h3>${escHtml(t.title)}</h3><p>${escHtml(t.sub)}</p></div>`).join('');
  }
  // চেনার উপায় পয়েন্ট
  if (Array.isArray(cfg.identifyPoints) && cfg.identifyPoints.length) {
    const box = $('#identifyList');
    if (box) box.innerHTML = cfg.identifyPoints.map((pt, ix) => `
      <div class="id-row ${ix % 2 === 0 ? 'rev' : ''}"><img src="${escHtml(pt.img || '/img/gur3.jpg')}" alt="${escHtml(pt.t)}"><div class="id-txt"><h3>${escHtml(pt.t)}</h3><p>${escHtml(pt.d)}</p></div></div>`).join('');
  }
  const socMap = { fb: cfg.facebookUrl, ig: cfg.instagramUrl, wa: cfg.whatsapp ? 'https://wa.me/' + String(cfg.whatsapp).replace(/\D/g, '') : '' };
  document.querySelectorAll('[data-soc]').forEach(a => {
    const v = socMap[a.dataset.soc];
    if (v) a.href = v;
  });
}

function applyApiData(cfgRes, prodRes, pkgRes) {
  const cfg = cfgRes && cfgRes.config ? cfgRes.config : null;
  if (cfg) {
    if (Number.isFinite(cfg.deliveryInside)) CONFIG.deliveryInside = cfg.deliveryInside;
    if (Number.isFinite(cfg.deliveryOutside)) CONFIG.deliveryOutside = cfg.deliveryOutside;
    if (cfg.bkashNo) CONFIG.payNumbers.bkash = cfg.bkashNo;
    if (cfg.nagadNo) CONFIG.payNumbers.nagad = cfg.nagadNo;
    if (cfg.payMethods) CONFIG.payMethods = cfg.payMethods;
    CONFIG.bkashGateway = !!cfg.bkashGateway;
    CONFIG.nagadGateway = !!cfg.nagadGateway;
    if (cfg.theme) applyGurTheme(cfg.theme);
  }
  if (prodRes && Array.isArray(prodRes.products) && prodRes.products.length) {
    CONFIG.products = prodRes.products.map(p => ({
      id: p.id, name: p.name, desc: p.description || '', pricePerKg: p.price,
      img: (p.images && p.images[0]) || '/img/gur3.jpg', pos: p.imgPos || 'center', details: p.details || [], variants: p.variants || [],
      perKg: !!p.perKg, unitLabel: p.unitLabel || '',
    }));
    CONFIG.products.forEach(p => { if (!(p.id in selKg)) selKg[p.id] = 1; });
  }
  if (pkgRes && Array.isArray(pkgRes.packages) && pkgRes.packages.length) CONFIG.packages = pkgRes.packages;
  if (cfgRes && Array.isArray(cfgRes.reviews) && cfgRes.reviews.length) {
    CONFIG.reviews = cfgRes.reviews.map(r => ({ name: r.name, city: r.city || '', img: r.image || '', text: r.text, rating: r.rating || 5 }));
  }
  if (cfgRes && Array.isArray(cfgRes.faqs) && cfgRes.faqs.length) CONFIG.faqs = cfgRes.faqs;
  applyConfig(cfg);
}

/* ---------- init ---------- */
async function boot() {
  try {
    const [cfgRes, prodRes, pkgRes] = await Promise.all([
      // হেডের ইনলাইন স্ক্রিপ্ট ফেচ শুরু করে থাকলে (থিম গেট) সেই একই প্রমিস — ডুপ্লিকেট ফেচ নয়
      window.__cfgP || fetch('/api/site-config').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/products').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/packages').then(r => r.ok ? r.json() : null).catch(() => null),
    ]);
    applyApiData(cfgRes, prodRes, pkgRes);
  } catch (e) { /* API না থাকলে বিল্ট-ইন CONFIG-ই ফলব্যাক — সাইট ভাঙবে না */ }
  // আসল থিম প্রয়োগ হয়ে গেছে (ব্যর্থ হলেও ফলব্যাক থিমই চূড়ান্ত) — থিম গেট তোলো, পেজ কখনো আটকে থাকবে না
  document.documentElement.classList.remove('tgate');
  renderProducts();
  renderPackages();
  renderReviews();
  renderFaqs();
  renderCartUI();
  renderSummary();
  initAreas();
  initPayment();
  applyPayVisibility();
}
boot();
