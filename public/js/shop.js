/* Ghorer Bazar — Storefront Engine (Ghorer Bazar style) */
(function () {
  'use strict';
  function bn(s) { return String(s); }
  function taka(n) {
    return '৳ ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(id) { return document.getElementById(id); }
  function api(path, opts) {
    return fetch(path, opts || {}).then(function (r) {
      return r.json().then(function (data) { return { status: r.status, ok: r.ok, data: data }; });
    });
  }
  function toast(text) {
    var t = el('toast');
    if (!t) return;
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  /* ── Demo fallback (when there is no API — preview only) ── */
  var DEMO = {
    config: {
      shopName: 'খাঁটি গুড়', tagline: 'খাঁটি খেজুরের গুড়ের রাজকীয় স্বাদ',
      whatsapp: '8801700000000', supportWhatsapp: '', messenger: '', phoneDisplay: '01700-000000', email: 'hello@example.com', address: 'ঢাকা, বাংলাদেশ',
      bkashNo: '01700-000000', nagadNo: '01700-000000', deliveryInside: 60, deliveryOutside: 120,
      announcement: '',
      heroTitle: '', heroSub: '', heroImage: '/img/demo/hero-banner.jpg', heroImage2: '/img/demo/hero-banner-2.jpg', heroTag: '', statsList: '',
      popupEnabled: false, popupImage: '', popupTitle: '', popupSub: '', popupLink: '',
      offerTitle: 'Special Offer', offerSub: 'খাঁটি খেজুরের গুড়ে বিশেষ ছাড় চলছে।', offerImage: '/img/demo/offer-banner.jpg',
      whyTitle: '', facebookUrl: '', instagramUrl: '', youtubeUrl: '',
      showCategories: true, showOffer: true, showReviews: true, showFaq: true,
      sections: { hero: true, categories: true, topselling: true, catsections: true, justforyou: true, testimonials: true },
      theme: { brand: '#D4AF37', dark: '#A8842C', accent: '#D4AF37', soft: '#221E18', bg: '#131211', surface: '#1A1815', surface2: '#221D10', text: '#ECE5D3', muted: '#B9AD8D', border: '#3A3319', radius: 10, font: 'hind-siliguri', palette: 'gur' },
      licensed: false,
    },
    categories: [],
    products: [
      { id: 'patali', name: 'পাটালি গুড়', categoryId: '', price: 500, oldPrice: null, description: 'গোল, ঘন পাটালি — পিঠা-পায়েসের প্রাণ।', images: ['/img/gur3.jpg'], sizes: [], colors: [], stock: 99, featured: false, perKg: true },
      { id: 'danadar', name: 'দানাদার গুড়', categoryId: '', price: 480, oldPrice: null, description: 'নলেন দানাদার — চা ও শরবতের জন্য সেরা।', images: ['/img/gur2-bowl.jpg'], sizes: [], colors: [], stock: 99, featured: false, perKg: true },
      { id: 'jhola', name: 'ঝোলা গুড়', categoryId: '', price: 480, oldPrice: null, description: 'চকচকে ঘন নলেন ঝোলা — পিঠা ও ডেজার্টের সঙ্গী।', images: ['/img/gur4.jpg'], sizes: [], colors: [], stock: 99, featured: false, perKg: true },
      { id: 'chocolate', name: 'চকলেট গুড়', categoryId: '', price: 600, oldPrice: null, description: 'প্রিমিয়াম বিজ চকলেট গুড় — সরাসরি খাওয়ার মজাই আলাদা।', images: ['/img/gur3.jpg'], sizes: [], colors: [], stock: 99, featured: false, perKg: true },
    ],
    reviews: [
      { id: 1, name: 'তানিয়া', text: 'উপহার হিসেবে পাঠিয়েছিলাম শ্বশুরবাড়িতে — সবাই জিজ্ঞেস করেছে কোথা থেকে নিলাম।', rating: 5, role: '', city: 'ঢাকা', image: '/img/customers/c1.jpg' },
      { id: 2, name: 'মাহমুদ', text: 'প্যাকেজিংটাই এত সুন্দর, খুলতেই গুড়ের ঘ্রাণ। স্বাদ তো আছেই।', rating: 5, role: '', city: 'রাজশাহী', image: '/img/customers/c2.jpg' },
      { id: 3, name: 'রুমা আক্তার', text: 'গিফট প্যাকটা খুলেই সবাই মুগ্ধ — বক্স, প্যাকেজিং, সবকিছুই একদম প্রিমিয়াম।', rating: 5, role: '', city: 'চট্টগ্রাম', image: '/img/customers/c3.jpg' },
      { id: 4, name: 'সাকিব হাসান', text: 'ঝোলা গুড় দিয়ে ভাপা পিঠা বানিয়েছি — একদম ছোটবেলার সেই স্বাদ ফিরে এলো।', rating: 5, role: '', city: 'সিলেট', image: '/img/customers/c4.jpg' },
    ],
    faqs: [],
    pages: {},
  };

  var CFG = DEMO.config;
  var CATS = DEMO.categories;
  function topCats() { return CATS.filter(function (c) { return !c.parent; }); }
  function subsOf(id) { return CATS.filter(function (c) { return c.parent === id; }); }
  function inCat(p, id) {
    if (p.categoryId === id) return true;
    return subsOf(id).some(function (sc) { return sc.id === p.categoryId; });
  }
  var PRODUCTS = DEMO.products;
  var REVIEWS = DEMO.reviews;
  var FAQS = DEMO.faqs;
  var state = { filter: 'all', query: '', sort: 'default', jfy: 10 };

  /* ── Homepage sections on/off (Admin → Homepage Sections) — missing key means ON ── */
  function secOn(key) { return !(CFG.sections && CFG.sections[key] === false); }

  /* ── Theme ── */
  var FONT_PRESETS = {
    modern: { family: "'Poppins','Hind Siliguri Fixed By Fahim',sans-serif", url: '' },
    poppins: { family: "'Poppins',sans-serif", url: 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap' },
    inter: { family: "'Inter',sans-serif", url: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap' },
    roboto: { family: "'Roboto',sans-serif", url: 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap' },
    manrope: { family: "'Manrope',sans-serif", url: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap' },
    'hind-siliguri': { family: "'Hind Siliguri Fixed By Fahim',sans-serif", url: '' },
    'noto-sans-bengali': { family: "'Noto Sans Bengali',sans-serif", url: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap' },
    'baloo-da-2': { family: "'Baloo Da 2',cursive", url: 'https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@500;600;700;800&display=swap' },
    'tiro-bangla': { family: "'Tiro Bangla',serif", url: 'https://fonts.googleapis.com/css2?family=Tiro+Bangla&display=swap' },
    serif: { family: "'Noto Serif Bengali',serif", url: '' },
    'playfair-display': { family: "'Playfair Display',serif", url: 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700;800&display=swap' },
    custom: { family: "'ShopCustom','Hind Siliguri Fixed By Fahim',sans-serif", url: '' },
  };
  function applyFontKey(key) {
    var p = FONT_PRESETS[key] || FONT_PRESETS.modern;
    var r = document.documentElement.style;
    r.setProperty('--head-font', p.family);
    r.setProperty('--body-font', p.family);
    if (key === 'custom') {
      if (!document.getElementById('shopFontFace')) {
        var st = document.createElement('style');
        st.id = 'shopFontFace';
        st.textContent = "@font-face{font-family:'ShopCustom';src:url('/api/font');font-display:swap}";
        document.head.appendChild(st);
      }
    } else if (p.url) {
      var lk = document.getElementById('shopFontCss');
      if (!lk) { lk = document.createElement('link'); lk.id = 'shopFontCss'; lk.rel = 'stylesheet'; document.head.appendChild(lk); }
      if (lk.getAttribute('href') !== p.url) lk.setAttribute('href', p.url);
    }
  }
  var THEME_DEFAULTS = { bg: '#131211', surface: '#1A1815', surface2: '#221D10', text: '#ECE5D3', muted: '#B9AD8D', border: '#3A3319' };
  function onColorFor(hex) {
    var n = parseInt(String(hex || '').replace('#', ''), 16);
    if (isNaN(n)) return '#171307';
    var lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.62 ? '#171307' : '#FFFFFF';
  }
  function applyTheme(t) {
    if (!t || !t.brand) return;
    var r = document.documentElement.style;
    r.setProperty('--brand', t.brand);
    r.setProperty('--brand-d', t.dark || t.brand);
    r.setProperty('--accent', t.accent || '#FFA726');
    r.setProperty('--soft', t.soft || '#F7F3EC');
    r.setProperty('--radius', (t.radius || 10) + 'px');
    // সারফেস ফিল্ড — পুরনো থিমে না থাকলে গুড় ডিফল্ট (থিম ভাঙে না)।
    // --card/--ink/--mut/--line হলো global.css-এর নামে alias।
    for (var k in THEME_DEFAULTS) r.setProperty('--' + k, t[k] || THEME_DEFAULTS[k]);
    r.setProperty('--card', t.surface || THEME_DEFAULTS.surface);
    r.setProperty('--ink', t.text || THEME_DEFAULTS.text);
    r.setProperty('--mut', t.muted || THEME_DEFAULTS.muted);
    r.setProperty('--line', t.border || THEME_DEFAULTS.border);
    r.setProperty('--on-brand', onColorFor(t.brand));
    r.setProperty('--on-accent', onColorFor(t.accent || t.brand));
    applyFontKey(t.font || 'modern');
    try { localStorage.setItem('cs-theme', JSON.stringify(t)); } catch (e) {}
  }

  /* ── Cart ── */
  function getCart() {
    try { return JSON.parse(localStorage.getItem('cs_cart') || '[]'); } catch (e) { return []; }
  }
  function setCart(c) {
    try { localStorage.setItem('cs_cart', JSON.stringify(c)); } catch (e) {}
    renderCartBadge();
    renderDrawer();
    if (el('cartPageBody')) renderCartPage();
    if (el('coItems')) renderCheckoutSummary();
    refreshCardAreas();
  }
  // ── ভেরিয়েন্ট হেল্পার: variants অ্যারে-ই মূল; sizes/colors তার Size/রঙ গ্রুপের শর্টকাট ──
  function effVariants(p) {
    if (p.variants && p.variants.length) return p.variants;
    var out = [];
    if (p.sizes && p.sizes.length) out.push({ name: 'Size', values: p.sizes });
    if (p.colors && p.colors.length) out.push({ name: 'Color', values: p.colors });
    return out;
  }
  function isSizeName(n) { n = String(n || '').trim().toLowerCase(); return n === 'size' || n === 'সাইজ'; }
  function isColorName(n) { n = String(n || '').trim().toLowerCase(); return n === 'color' || n === 'colour' || n === 'রঙ'; }
  function varsKey(vars) {
    if (!vars || typeof vars !== 'object') return '';
    return Object.keys(vars).sort().map(function (k) { return k + '=' + vars[k]; }).join('|');
  }
  function hasVars(i) { return !!((i.vars && Object.keys(i.vars).length) || i.size || i.color); }
  function varText(i) {
    if (i.vars && Object.keys(i.vars).length) return Object.keys(i.vars).map(function (k) { return k + ': ' + i.vars[k]; }).join(' • ');
    return [i.size, i.color].filter(Boolean).join(' • ');
  }
  function cartKey(i) { return i.id + '|' + (i.size || '') + '|' + (i.color || '') + '|' + varsKey(i.vars); }
  // ── Tracking events (Meta Pixel / GA4 / TikTok) ──
  // Base snippets are injected by the server only when the shop owner has enabled
  // them in Admin → Marketing & SEO; here we simply fire events if a network exists.
  function cookieVal(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function trackEv(name, items, value, orderNo) {
    try {
      if (name === 'view') {
        window.__viewed = window.__viewed || {};
        var vid = (items && items[0] && items[0].id) || '';
        if (window.__viewed[vid]) return;
        window.__viewed[vid] = true;
      }
      var ids = (items || []).map(function (i) { return i.id; });
      var gaItems = (items || []).map(function (i) { return { item_id: i.id, item_name: i.name || '', price: i.price || 0, quantity: i.qty || 1 }; });
      if (name === 'purchase') {
        // Purchase সুরক্ষা: অর্ডার নম্বর + যাচাই করা সংখ্যা-মান ছাড়া কখনোই ফায়ার নয় (NaN/0-মাস্কিং = Meta-তে invalid value),
        // আর sessionStorage গার্ডে প্রতি অর্ডারে ঠিক একবার — রিফ্রেশ/ব্যাক/পুনঃরেন্ডারে দ্বিতীয়বার নয়।
        var pVal = (value === null || value === undefined || value === '') ? NaN : Number(value);
        if (!orderNo || !isFinite(pVal)) { try { console.warn('[track] Purchase skipped: missing order number or invalid total.'); } catch (e) {} return; }
        try {
          if (sessionStorage.getItem('pur_' + orderNo)) return;
          sessionStorage.setItem('pur_' + orderNo, '1');
        } catch (e) {}
        value = pVal;
      }
      if (typeof window.fbq === 'function') {
        var fbName = { view: 'ViewContent', cart: 'AddToCart', checkout: 'InitiateCheckout', purchase: 'Purchase' }[name];
        if (fbName) {
          var params = { content_ids: ids, content_type: 'product', value: value || 0, currency: 'BDT' };
          if (name === 'purchase') {
            params.contents = (items || []).map(function (i) { return { id: i.id, quantity: i.qty || 1, item_price: i.price || 0 }; });
            params.num_items = (items || []).reduce(function (s, i) { return s + (i.qty || 1); }, 0);
            window.fbq('track', fbName, params, { eventID: 'purchase_' + orderNo });
          } else window.fbq('track', fbName, params);
        }
      }
      if (typeof window.gtag === 'function') {
        var gaName = { view: 'view_item', cart: 'add_to_cart', checkout: 'begin_checkout', purchase: 'purchase' }[name];
        if (gaName) {
          var gp = { currency: 'BDT', value: value || 0, items: gaItems };
          if (name === 'purchase' && orderNo) gp.transaction_id = orderNo;
          window.gtag('event', gaName, gp);
        }
      }
      if (window.ttq && typeof window.ttq.track === 'function') {
        var ttName = { view: 'ViewContent', cart: 'AddToCart', checkout: 'InitiateCheckout', purchase: 'CompletePayment' }[name];
        if (ttName) window.ttq.track(ttName, { content_id: ids[0] || '', content_type: 'product', value: value || 0, currency: 'BDT' });
      }
    } catch (e) { /* tracking never breaks shopping */ }
  }
  function addToCart(prod, qty, size, color, silent, flyImg, vars) {
    // Snapshot the photo's position FIRST — setCart() re-renders the cards,
    // which detaches the <img> and zeroes its rect before the flight starts.
    var snap = null;
    if (!silent && flyImg && flyImg.getBoundingClientRect) {
      var r0 = flyImg.getBoundingClientRect();
      if (r0.width) snap = { left: r0.left, top: r0.top, width: r0.width, height: r0.height, src: flyImg.currentSrc || flyImg.src || '' };
    }
    var cart = getCart();
    var key = cartKey({ id: prod.id, size: size || '', color: color || '', vars: vars || {} });
    var found = null;
    cart.forEach(function (i) { if (cartKey(i) === key) found = i; });
    if (found) found.qty = Math.min(20, found.qty + qty);
    else cart.push({ id: prod.id, name: prod.name, price: prod.price, image: (prod.images || [])[0] || '', qty: qty, size: size || '', color: color || '', vars: vars || {} });
    setCart(cart);
    if (!silent) trackEv('cart', [{ id: prod.id, name: prod.name, price: prod.price, qty: qty }], prod.price * qty);
    if (snap) flyToCart(snap);
  }
  // The product photo flies into the cart — the customer sees the item land in it
  function flyToCart(snap) {
    try {
      var sr = snap;
      if (!sr || !sr.width) return;
      var target = null;
      ['floatCart', 'cartBtn', 'mnavCart'].forEach(function (id) {
        if (target) return;
        var t = el(id);
        if (t && !t.hidden) { var r = t.getBoundingClientRect(); if (r.width > 0 && r.bottom > 0 && r.top < innerHeight) target = t; }
      });
      if (!target) return;
      var tr = target.getBoundingClientRect();
      var ghost = document.createElement('img');
      ghost.src = sr.src || '';
      if (!ghost.src) return;
      ghost.className = 'flyimg';
      ghost.style.left = sr.left + 'px'; ghost.style.top = sr.top + 'px';
      ghost.style.width = sr.width + 'px'; ghost.style.height = sr.height + 'px';
      document.body.appendChild(ghost);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          ghost.style.left = (tr.left + tr.width / 2 - 15) + 'px';
          ghost.style.top = (tr.top + tr.height / 2 - 15) + 'px';
          ghost.style.width = '30px'; ghost.style.height = '30px';
          ghost.style.opacity = '.2'; ghost.style.borderRadius = '50%';
        });
      });
      setTimeout(function () {
        ghost.remove();
        [target, el('mnavCartCount'), el('cartCount')].forEach(function (n) {
          if (!n) return;
          n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
        });
      }, 800);
    } catch (e) {}
  }
  function cartSubtotal() {
    return getCart().reduce(function (s, i) { return s + i.price * i.qty; }, 0);
  }
  function cartCount() {
    return getCart().reduce(function (s, i) { return s + i.qty; }, 0);
  }
  function renderCartBadge() {
    var n = cartCount();
    var b = el('cartCount');
    if (b) { b.hidden = n === 0; b.textContent = n; }
    var mb = el('mnavCartCount');
    if (mb) { mb.hidden = n === 0; mb.textContent = n; }
    var fi = el('fcItems');
    if (fi) fi.textContent = n + (n === 1 ? ' Item' : ' Items');
    var ft = el('fcTotal');
    if (ft) ft.textContent = taka(cartSubtotal());
  }
  function openDrawer() {
    var d = el('cartDrawer');
    if (d) { renderDrawer(); d.classList.add('open'); el('scrim').classList.add('on'); }
  }
  function closeDrawer() {
    var d = el('cartDrawer');
    if (d) { d.classList.remove('open'); el('scrim').classList.remove('on'); }
  }
  function changeQty(k, d) {
    var cart = getCart();
    cart.forEach(function (i) { if (cartKey(i) === k) i.qty = Math.max(1, Math.min(20, i.qty + d)); });
    setCart(cart);
  }
  function removeLine(k) {
    setCart(getCart().filter(function (i) { return cartKey(i) !== k; }));
  }
  var ymalPage = 0;
  var ymalWired = false;
  function ymalList() {
    var inCart = {};
    getCart().forEach(function (i) { inCart[i.id] = true; });
    return PRODUCTS.filter(function (p) { return !inCart[p.id]; }).slice(0, 9);
  }
  function ymalPageCount() { return Math.max(1, Math.ceil(ymalList().length / 3)); }
  function renderDrawer() {
    var box = el('drawerItems');
    if (!box) return;
    var cart = getCart();
    if (!cart.length) {
      box.innerHTML = '<div class="dempty"><span class="dic">🛒</span>No items in your cart!</div>';
    } else {
      box.innerHTML = cart.map(function (i) {
        var k = esc(cartKey(i));
        return '<div class="ditem">' +
          (i.image ? '<img src="' + esc(i.image) + '" alt="">' : '<span style="font-size:1.8rem">🛍️</span>') +
          '<div><div class="dn">' + esc(i.name) + '</div>' +
          (hasVars(i) ? '<div class="dv">' + esc(varText(i)) + '</div>' : '') +
          '<span class="qtymini"><button data-dec="' + k + '" aria-label="Decrease">−</button><span>' + i.qty + '</span><button data-inc="' + k + '" aria-label="Increase">+</button></span>' +
          '<div class="deq">× ' + taka(i.price) + ' = <b>' + taka(i.price * i.qty) + '</b></div></div>' +
          '<button class="drm" data-rm="' + k + '" aria-label="Remove item"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M9.5 6V4.8A.8.8 0 0 1 10.3 4h3.4a.8.8 0 0 1 .8.8V6M6.5 6.5l1 12a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5l1-12"/></svg></button></div>';
      }).join('');
    }
    var tot = el('drawerTotal');
    if (tot) tot.textContent = taka(cartSubtotal());
    box.querySelectorAll('[data-inc]').forEach(function (b) { b.addEventListener('click', function () { changeQty(b.getAttribute('data-inc'), 1); }); });
    box.querySelectorAll('[data-dec]').forEach(function (b) { b.addEventListener('click', function () { changeQty(b.getAttribute('data-dec'), -1); }); });
    box.querySelectorAll('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { removeLine(b.getAttribute('data-rm')); }); });
    // You May Also Like — paged 3 at a time via arrow buttons (no scroll / swipe)
    var yw = el('ymalWrap');
    if (yw) {
      var rest = ymalList();
      yw.hidden = !rest.length;
      var pages = Math.max(1, Math.ceil(rest.length / 3));
      if (ymalPage >= pages) ymalPage = pages - 1;
      if (ymalPage < 0) ymalPage = 0;
      var row = el('ymalRow');
      if (row) {
        row.innerHTML = rest.slice(ymalPage * 3, ymalPage * 3 + 3).map(function (p) {
          var img = (p.images || [])[0] || '';
          return '<div class="ycard">' + (img ? '<img src="' + esc(img) + '" alt="">' : '') +
            '<div class="yn">' + esc(p.name) + '</div><div class="yp">' + taka(p.price) + '</div>' +
            '<button class="yadd" data-add="' + esc(p.id) + '">Add</button></div>';
        }).join('');
        wireAddButtons(row);
      }
      var pv = el('ymalPrev'), nx = el('ymalNext');
      if (pv) pv.hidden = pages <= 1;
      if (nx) nx.hidden = pages <= 1;
      if (!ymalWired) {
        ymalWired = true;
        if (pv) pv.addEventListener('click', function () { var n = ymalPageCount(); ymalPage = (ymalPage - 1 + n) % n; renderDrawer(); });
        if (nx) nx.addEventListener('click', function () { var n = ymalPageCount(); ymalPage = (ymalPage + 1) % n; renderDrawer(); });
      }
    }
  }

  /* ── Product card ── */
  function catName(id) {
    var c = CATS.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : '';
  }
  function hasVariants(p) { return effVariants(p).length > 0; }
  function cartQtyFor(p) {
    if (hasVariants(p)) return 0;
    var q = 0;
    getCart().forEach(function (i) { if (i.id === p.id && !hasVars(i)) q += i.qty; });
    return q;
  }
  function badgesHtml(p) {
    var h = '';
    if (p.featured) h += '<span class="gbadge best">Best Selling</span>';
    return h ? '<span class="gbadges">' + h + '</span>' : '';
  }
  function tk0(n) { return '৳' + Number(n || 0).toLocaleString('en-US'); }
  function unitHtml(p) { return p.unitLabel ? '<span class="punit"> /' + esc(p.unitLabel) + '</span>' : ''; }
  function priceHtml(p) {
    var h = '<div class="pprice"><b>' + tk0(p.price) + '</b>' + unitHtml(p) + (p.oldPrice && p.oldPrice > p.price ? '<del>' + tk0(p.oldPrice) + '</del>' : '') + '</div>';
    if (p.oldPrice && p.oldPrice > p.price) h += '<div><span class="savepill">Save ' + tk0(p.oldPrice - p.price) + '</span></div>';
    return h;
  }
  function starsHtml(p) {
    var count = (p && p.ratingCount) || 0;
    if (!count) return '<div class="pstars none">No reviews yet</div>';
    var avg = Math.round((p.ratingAvg || 0));
    var st = '';
    for (var i = 0; i < 5; i++) st += i < avg ? '★' : '☆';
    return '<div class="pstars">' + st + ' <span>(' + count + ')</span></div>';
  }
  function stepperHtml(p) {
    return '<div class="stepper"><button class="sd" data-dec2="' + esc(p.id) + '" aria-label="Decrease">−</button><span>' + cartQtyFor(p) + '</span><button class="si" data-inc2="' + esc(p.id) + '" aria-label="Increase">+</button></div>';
  }
  function buttonAreaHtml(p) {
    if (!hasVariants(p) && cartQtyFor(p) > 0) return stepperHtml(p);
    return '<button class="addbtn" data-add="' + esc(p.id) + '">Add to Cart</button>';
  }
  function cardHtml(p) {
    var img = (p.images || [])[0] || '';
    return '<article class="pcard">' +
      '<a class="pimg" href="/product?id=' + encodeURIComponent(p.id) + '">' +
      (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name) + '" loading="lazy">' : '') + badgesHtml(p) + '</a>' +
      '<div class="pbody">' +
      '<span class="pname"><a href="/product?id=' + encodeURIComponent(p.id) + '">' + esc(p.name) + '</a></span>' +
      priceHtml(p) + starsHtml(p) +
      '<div class="pact">' + buttonAreaHtml(p) + '</div>' +
      '</div></article>';
  }
  function topCardHtml(p) {
    var img = (p.images || [])[0] || '';
    var btns;
    if (!hasVariants(p) && cartQtyFor(p) > 0) btns = stepperHtml(p);
    else btns = '<button class="addbtn2" data-add="' + esc(p.id) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.6" cy="20.2" r="1.5"/><circle cx="17.4" cy="20.2" r="1.5"/><path d="M2.8 3.2h2.1l2.4 12a1.6 1.6 0 0 0 1.6 1.3h7.8a1.6 1.6 0 0 0 1.6-1.3L20.2 7H6"/></svg>Add to Cart</button>' +
      '<button class="buynow" data-buy="' + esc(p.id) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.6" cy="20.2" r="1.5"/><circle cx="17.4" cy="20.2" r="1.5"/><path d="M2.8 3.2h2.1l2.4 12a1.6 1.6 0 0 0 1.6 1.3h7.8a1.6 1.6 0 0 0 1.6-1.3L20.2 7H6"/></svg>Buy Now</button>';
    return '<article class="tcard">' +
      (p.featured ? '<span class="bestribbon"><svg viewBox="0 0 24 24"><path d="M12.7 2.3c.4 3.2-.9 5.2-2.4 7C8.9 11 8 12.4 8 14.2A4.6 4.6 0 0 0 12.6 19a4.9 4.9 0 0 0 4.9-5.1c0-1.5-.6-2.7-1.3-4-.3 1-.9 1.8-1.8 2.3.5-3.4-.1-7-1.7-9.9zM12.6 21.5A6.9 6.9 0 0 1 5.5 14c0-2.6 1.3-4.6 2.7-6.4C9.8 5.5 11.3 3.6 11.2 1c2.9 2.3 4.4 5.6 4.1 9 .6-.5 1.1-1.2 1.4-2.1 1.6 1.9 2.8 4 2.8 6.5a6.9 6.9 0 0 1-6.9 7.6z"/></svg>Best Selling</span>' : '') +
      '<a class="timg" href="/product?id=' + encodeURIComponent(p.id) + '">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name) + '" loading="lazy">' : '') + '</a>' +
      '<div class="tbody"><span class="pname"><a href="/product?id=' + encodeURIComponent(p.id) + '">' + esc(p.name) + '</a></span>' +
      priceHtml(p) +
      '<div class="tbtns">' + btns + '</div></div></article>';
  }
  function wireAddButtons(scope) {
    (scope || document).querySelectorAll('[data-add]').forEach(function (b) {
      if (b._wired) return;
      b._wired = true;
      b.addEventListener('click', function () {
        var p = PRODUCTS.filter(function (x) { return x.id === b.getAttribute('data-add'); })[0];
        if (!p) return;
        if (hasVariants(p)) { location.href = '/product?id=' + encodeURIComponent(p.id); return; }
        var card = b.closest('article');
        addToCart(p, 1, '', '', false, card ? card.querySelector('img') : null);
      });
    });
    (scope || document).querySelectorAll('[data-buy]').forEach(function (b) {
      if (b._wired) return;
      b._wired = true;
      b.addEventListener('click', function () {
        var p = PRODUCTS.filter(function (x) { return x.id === b.getAttribute('data-buy'); })[0];
        if (!p) return;
        if (hasVariants(p)) { location.href = '/product?id=' + encodeURIComponent(p.id); return; }
        addToCart(p, 1, '', '', true);
        location.href = '/checkout';
      });
    });
    (scope || document).querySelectorAll('[data-inc2]').forEach(function (b) {
      if (b._wired) return;
      b._wired = true;
      b.addEventListener('click', function () {
        var p = PRODUCTS.filter(function (x) { return x.id === b.getAttribute('data-inc2'); })[0];
        if (p) addToCart(p, 1, '', '', true);
      });
    });
    (scope || document).querySelectorAll('[data-dec2]').forEach(function (b) {
      if (b._wired) return;
      b._wired = true;
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-dec2');
        var cart = getCart();
        cart.forEach(function (i) { if (i.id === id && !hasVars(i)) i.qty -= 1; });
        setCart(cart.filter(function (i) { return i.qty > 0; }));
      });
    });
  }
  function refreshCardAreas() {
    if (el('prodGrid')) renderHome();
    if (el('catPage')) initCategoryPage();
    if (el('pdWrap')) syncPdButton();
  }

  /* ── Hero slider ── */
  var heroIdx = 0;
  function heroGo(n) {
    var track = el('heroSlides');
    if (!track || !track.children.length) return;
    heroIdx = (n + track.children.length) % track.children.length;
    track.style.transform = 'translateX(-' + heroIdx * 100 + '%)';
    var dots = el('heroDots');
    if (dots) Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === heroIdx); });
  }
  function initHero() {
    var track = el('heroSlides');
    if (!track) return;
    var slides = [];
    [CFG.heroImage, CFG.heroImage2].forEach(function (s) { if (s && slides.indexOf(s) < 0) slides.push(s); });
    if (!slides.length) slides = [''];
    track.innerHTML = slides.map(function (s) { return '<img src="' + esc(s) + '" alt="">'; }).join('');
    var dots = el('heroDots');
    if (dots) {
      dots.innerHTML = slides.map(function (_, i) { return '<i data-d="' + i + '" class="' + (i === 0 ? 'on' : '') + '"></i>'; }).join('');
      dots.querySelectorAll('[data-d]').forEach(function (d) {
        d.addEventListener('click', function () { heroGo(+d.getAttribute('data-d')); });
      });
    }
    var pv = el('heroPrev'), nx = el('heroNext');
    if (pv && !pv._w) { pv._w = 1; pv.addEventListener('click', function () { heroGo(heroIdx - 1); }); }
    if (nx && !nx._w) { nx._w = 1; nx.addEventListener('click', function () { heroGo(heroIdx + 1); }); }
    var side = el('heroSideImg');
    if (side && CFG.offerImage) side.src = CFG.offerImage;
    clearInterval(window._heroTimer);
    if (slides.length > 1) window._heroTimer = setInterval(function () { heroGo(heroIdx + 1); }, 4500);
    heroGo(heroIdx);
  }

  /* ── Homepage render ── */
  function catLinkHtml(c, cls) {
    var href = '/category?c=' + encodeURIComponent(c.id);
    return '<a class="' + (cls || '') + '" href="' + href + '" data-catlink="' + esc(c.id) + '">' + (cls === 'cattile'
      ? '<span class="cimg">' + (c.image ? '<img src="' + esc(c.image) + '" alt="' + esc(c.name) + '" loading="lazy">' : '') + '</span><b>' + esc(c.name) + '</b>'
      : esc(c.name)) + '</a>';
  }
  function wireCatLinks(scope) {
    // Category links now navigate to the dedicated category page (/category?c=<id>) —
    // no in-page interception. Kept as a no-op because many renderers call it.
  }
  /* ── Featured Categories carousel — a full screen of tiles at a time, arrows page through ── */
  var catPage = 0;
  function initCatCarousel() {
    var track = el('catGrid');
    if (!track) return;
    function perView() { return window.innerWidth <= 760 ? 3 : (window.innerWidth <= 1100 ? 5 : 6); }
    function pages() { return Math.max(1, Math.ceil(track.children.length / perView())); }
    function go(p) {
      catPage = ((p % pages()) + pages()) % pages();
      track.style.transform = 'translateX(-' + catPage * 100 + '%)';
      var hide = pages() <= 1;
      var pv = el('catPrev'), nx = el('catNext');
      if (pv) pv.style.visibility = hide ? 'hidden' : 'visible';
      if (nx) nx.style.visibility = hide ? 'hidden' : 'visible';
    }
    if (!track._carWired) {
      track._carWired = true;
      var pv = el('catPrev'), nx = el('catNext');
      if (pv) pv.addEventListener('click', function () { go(catPage - 1); });
      if (nx) nx.addEventListener('click', function () { go(catPage + 1); });
      window.addEventListener('resize', function () { go(catPage); });
    }
    go(catPage);
  }

  function renderHome() {
    if (!el('prodGrid')) return;
    // Hero section on/off
    var heroSec = el('heroSection');
    if (heroSec) heroSec.hidden = !secOn('hero');
    if (secOn('hero')) initHero();
    // Category tiles
    var catSec = el('catSection');
    if (catSec) catSec.hidden = CFG.showCategories === false || !secOn('categories') || !CATS.length;
    var cg = el('catGrid');
    if (cg) cg.innerHTML = topCats().map(function (c) { return catLinkHtml(c, 'cattile'); }).join('');
    initCatCarousel();
    // Top Selling (featured)
    var feat = PRODUCTS.filter(function (p) { return p.featured; });
    if (!feat.length) feat = PRODUCTS.slice(0, 4);
    var tg = el('topGrid');
    if (tg) {
      tg.innerHTML = feat.map(topCardHtml).join('');
      el('featSection').hidden = !secOn('topselling') || !feat.length;
    }
    // Category sections — first three categories that have products
    var cs = el('catSections');
    if (cs && !secOn('catsections')) cs.innerHTML = '';
    if (cs && secOn('catsections')) {
      var done = 0;
      cs.innerHTML = topCats().filter(function (c) { return PRODUCTS.some(function (p) { return inCat(p, c.id); }); }).slice(0, 3).map(function (c) {
        done++;
        var items = PRODUCTS.filter(function (p) { return inCat(p, c.id); }).slice(0, 5);
        return '<section class="blk" style="padding-top:6px"><div class="wrap">' +
          '<div class="shead"><div><h2>' + esc(c.name) + '</h2></div><a class="viewmore" href="/category?c=' + esc(c.id) + '" data-catlink="' + esc(c.id) + '">View More →</a></div>' +
          '<div class="pgrid g5">' + items.map(cardHtml).join('') + '</div></div></section>';
      }).join('');
    }
    // Just For You (all-products grid) on/off
    var jfySec = el('products');
    if (jfySec) jfySec.hidden = !secOn('justforyou');
    renderProdGrid();
    // Reviews / Testimonials
    var rs = el('reviewSection');
    if (rs) rs.hidden = CFG.showReviews === false || !secOn('testimonials') || !REVIEWS.length;
    var rg = el('reviewGrid');
    if (rg) {
      var rlist = REVIEWS.slice(0, 9);
      rg.innerHTML = rlist.map(function (r) {
        var stars = '';
        for (var i = 0; i < 5; i++) stars += i < (r.rating || 5) ? '★' : '☆';
        var ini = String(r.name || '').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).slice(0, 2).join('');
        return '<div class="rcard"><p>' + esc(r.text) + '</p><div class="rstars">' + stars + '</div>' +
          '<div class="rwho"><span class="ravatar">' + (r.image ? '<img src="' + esc(r.image) + '" alt="" loading="lazy">' : esc(ini)) + '</span><span><b>' + esc(r.name) + '</b><small>' + esc(r.role || 'Verified Buyer') + '</small></span></div></div>';
      }).join('');
      initReviewSlider(rlist.length);
    }
    wireCatLinks(document);
    wireAddButtons(document);
  }
  function setFilter(f) {
    state.filter = f || 'all';
    state.jfy = 10;
    renderProdGrid();
  }
  function filteredList() {
    var list = PRODUCTS.slice();
    if (state.filter === 'offer') list = list.filter(function (p) { return p.oldPrice && p.oldPrice > p.price; });
    else if (state.filter !== 'all') list = list.filter(function (p) { return inCat(p, state.filter); });
    if (state.query) {
      var q = state.query.toLowerCase();
      list = list.filter(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; });
    }
    if (state.sort === 'price-asc') list.sort(function (a, b) { return a.price - b.price; });
    if (state.sort === 'price-desc') list.sort(function (a, b) { return b.price - a.price; });
    if (state.sort === 'name') list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return list;
  }
  function renderProdGrid() {
    var grid = el('prodGrid');
    if (!grid) return;
    var list = filteredList();
    var shown = list.slice(0, state.jfy);
    grid.innerHTML = shown.map(cardHtml).join('');
    var em = el('prodEmpty');
    if (em) {
      em.hidden = list.length > 0;
      if (!list.length) {
        if (state.query) em.innerHTML = 'No products found for &ldquo;' + esc(state.query) + '&rdquo;.<br><button type="button" class="btn" id="emptyClear" style="margin-top:14px">View All Products</button>';
        else em.innerHTML = 'No products found matching your filters.<br><button type="button" class="btn ghost" id="emptyClear" style="margin-top:14px">Clear Filters</button>';
        var ec = el('emptyClear');
        if (ec) ec.addEventListener('click', function () {
          state.query = '';
          var si = el('searchInput'); if (si) si.value = '';
          setFilter('all');
          try { history.replaceState(null, '', location.pathname); } catch (e) {}
        });
      }
    }
    var pc = el('prodCount');
    if (pc) pc.textContent = bn(list.length) + ' products found';
    var lm = el('loadMoreBtn');
    if (lm) {
      lm.style.display = list.length > shown.length ? '' : 'none';
      if (!lm._w) {
        lm._w = 1;
        lm.addEventListener('click', function () { state.jfy += 10; renderProdGrid(); });
      }
    }
    wireAddButtons(grid);
  }


  /* ── Category page (/category?c=<id>) — separate page per category, sidebar filters ── */
  /* Category page state — the page first paints with fallback data, then the real
     catalog arrives async; the page MUST re-render with real data, so rendering is
     driven from this shared state and event listeners bind only once. */
  var catState = null;
  function catCurrentList() {
    var list = catState.base.slice();
    var mn = parseFloat(el('priceMin').value), mx = parseFloat(el('priceMax').value);
    if (!isNaN(mn)) list = list.filter(function (p) { return p.price >= mn; });
    if (!isNaN(mx)) list = list.filter(function (p) { return p.price <= mx; });
    if (el('flagBest').checked) list = list.filter(function (p) { return p.featured; });
    if (el('flagSale').checked) list = list.filter(function (p) { return p.oldPrice && p.oldPrice > p.price; });
    var s = el('sortSel').value;
    if (s === 'price-asc') list.sort(function (a, b) { return a.price - b.price; });
    else if (s === 'price-desc') list.sort(function (a, b) { return b.price - a.price; });
    else if (s === 'latest') list.reverse();
    return list;
  }
  function renderCatPage() {
    if (!catState) return;
    var list = catCurrentList();
    var slice = list.slice(0, catState.shown);
    el('catGrid').innerHTML = slice.map(cardHtml).join('');
    wireAddButtons(el('catGrid'));
    el('catEmpty').hidden = list.length > 0;
    el('showRes').textContent = list.length ? 'Showing 1 - ' + slice.length + ' of ' + list.length + ' results' : 'No results';
    el('catMore').style.display = list.length > slice.length ? '' : 'none';
    var anyF = el('priceMin').value || el('priceMax').value || el('flagBest').checked || el('flagSale').checked;
    el('clearFilters').hidden = !anyF;
  }
  function initCategoryPage() {
    var root = el('catPage');
    if (!root) return;
    var cid = new URLSearchParams(location.search).get('c') || 'all';
    var cat = CATS.filter(function (c) { return c.id === cid; })[0] || null;
    if (!cat && cid !== 'all' && cid !== 'offer') cid = 'all';
    var parent = cat && cat.parent ? CATS.filter(function (c) { return c.id === cat.parent; })[0] : null;
    var title = cid === 'all' ? 'All Products' : cid === 'offer' ? 'Hot Deals' : cat.name;
    el('catTitle').textContent = title;
    document.title = title + ' — ' + CFG.shopName;
    el('catCrumbs').innerHTML = '<a href="/">Home</a>' +
      (parent ? ' <span>›</span> <a href="/category?c=' + esc(parent.id) + '">' + esc(parent.name) + '</a>' : '') +
      ' <span>›</span> <b>' + esc(title) + '</b>';
    // Sidebar: Filter By Category — subs of the current/parent category, else all top categories
    var sideList = [];
    if (cat && !cat.parent) sideList = subsOf(cat.id);
    else if (cat && cat.parent) sideList = subsOf(cat.parent);
    if (!sideList.length) sideList = topCats();
    el('sideCats').innerHTML = sideList.map(function (c) {
      var n = PRODUCTS.filter(function (p) { return inCat(p, c.id); }).length;
      return '<a class="sidecat' + (c.id === cid ? ' on' : '') + '" href="/category?c=' + esc(c.id) + '">' + esc(c.name) + '<span>' + n + '</span></a>';
    }).join('');
    var base;
    if (cid === 'all') base = PRODUCTS.slice();
    else if (cid === 'offer') base = PRODUCTS.filter(function (p) { return p.oldPrice && p.oldPrice > p.price; });
    else base = PRODUCTS.filter(function (p) { return inCat(p, cid); });
    var keepShown = catState && catState.cid === cid ? catState.shown : (parseInt(el('showSel').value, 10) || 16);
    catState = { cid: cid, base: base, shown: keepShown };
    var prices = base.map(function (p) { return p.price; });
    if (prices.length) {
      el('priceMin').placeholder = String(Math.min.apply(null, prices));
      el('priceMax').placeholder = String(Math.max.apply(null, prices));
    }
    if (!root._init) {
      root._init = 1;
      function resetShown() { catState.shown = parseInt(el('showSel').value, 10) || 16; }
      el('priceGo').addEventListener('click', function () { resetShown(); renderCatPage(); });
      ['flagBest', 'flagSale'].forEach(function (id) { el(id).addEventListener('change', function () { resetShown(); renderCatPage(); }); });
      el('sortSel').addEventListener('change', function () { resetShown(); renderCatPage(); });
      el('showSel').addEventListener('change', function () { resetShown(); renderCatPage(); });
      el('catMore').addEventListener('click', function () { catState.shown += parseInt(el('showSel').value, 10) || 16; renderCatPage(); });
      function clearAll() {
        el('priceMin').value = ''; el('priceMax').value = '';
        el('flagBest').checked = false; el('flagSale').checked = false;
        resetShown(); renderCatPage();
      }
      el('clearFilters').addEventListener('click', clearAll);
      el('clearFilters2').addEventListener('click', clearAll);
      // Mobile: sidebar becomes a drawer
      var side = el('catSide'), scrim = el('catScrim');
      function openSide(o) { side.classList.toggle('open', o); scrim.classList.toggle('on', o); }
      el('filterBtn').addEventListener('click', function () { openSide(true); });
      el('catSideClose').addEventListener('click', function () { openSide(false); });
      scrim.addEventListener('click', function () { openSide(false); });
    }
    renderCatPage();
  }

  /* ── Testimonial slider — auto-rotates, pauses on hover ── */
  var rTimer = null;
  function initReviewSlider(count) {
    var vp = el('reviewViewport'), track = el('reviewGrid'), dots = el('reviewDots');
    if (!vp || !track || !dots) return;
    if (rTimer) { clearInterval(rTimer); rTimer = null; }
    if (count < 2) { dots.innerHTML = ''; track.style.transform = ''; return; }
    var idx = 0;
    function visible() { return window.innerWidth <= 640 ? 1 : window.innerWidth <= 1024 ? 2 : 3; }
    function maxIdx() { return Math.max(0, count - visible()); }
    function renderDots() {
      dots.innerHTML = '';
      for (var i = 0; i <= maxIdx(); i++) {
        var d = document.createElement('button');
        d.className = 'rdot' + (i === idx ? ' on' : '');
        d.type = 'button';
        d.setAttribute('aria-label', 'Show reviews page ' + (i + 1));
        (function (n) { d.addEventListener('click', function () { go(n); restart(); }); })(i);
        dots.appendChild(d);
      }
    }
    function go(n) {
      idx = n > maxIdx() ? 0 : n;
      var card = track.children[0];
      var w = card ? card.getBoundingClientRect().width + 18 : 0;
      track.style.transform = 'translateX(' + (-idx * w) + 'px)';
      renderDots();
    }
    function restart() {
      if (rTimer) clearInterval(rTimer);
      rTimer = setInterval(function () { go(idx + 1); }, 4000);
    }
    vp.onmouseenter = function () { if (rTimer) clearInterval(rTimer); };
    vp.onmouseleave = restart;
    go(0);
    restart();
  }

  /* ── Mobile nav marquee ──
     On small screens the category bar scrolls by itself like a train (seamless
     loop via cloned items). Any touch pauses it; it resumes ~2s after the finger
     lifts, and manual swiping keeps working while paused. Desktop is untouched. */
  function initNavMarquee(cn) {
    if (!cn) return;
    var mq = cn._mq || (cn._mq = { wired: false, paused: false, pos: 0, half: 0, raf: 0, last: 0, resumeTimer: 0 });
    // Drop clones from a previous render (fillNav rebuilt the items)
    Array.prototype.slice.call(cn.querySelectorAll('[data-mqclone]')).forEach(function (n) { n.remove(); });
    mq.half = 0;
    var mobile = window.innerWidth <= 860 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!mobile || cn.scrollWidth <= cn.clientWidth + 4) {
      if (mq.raf) { cancelAnimationFrame(mq.raf); mq.raf = 0; }
      return;
    }
    // Clone the whole set once → scrolling past the first set shows the same
    // items again, so subtracting one set's width loops invisibly
    mq.half = cn.scrollWidth;
    Array.prototype.slice.call(cn.children).forEach(function (n) {
      var c = n.cloneNode(true);
      c.setAttribute('data-mqclone', '1');
      c.setAttribute('aria-hidden', 'true');
      cn.appendChild(c);
    });
    if (!mq.wired) {
      mq.wired = true;
      function pause() {
        mq.paused = true;
        if (mq.resumeTimer) { clearTimeout(mq.resumeTimer); mq.resumeTimer = 0; }
      }
      function resumeSoon() {
        if (mq.resumeTimer) clearTimeout(mq.resumeTimer);
        mq.resumeTimer = setTimeout(function () {
          mq.paused = false;
          mq.pos = cn.scrollLeft;
          mq.last = 0;
        }, 2000);
      }
      cn.addEventListener('pointerdown', pause);
      cn.addEventListener('touchstart', pause, { passive: true });
      cn.addEventListener('wheel', pause, { passive: true });
      cn.addEventListener('pointerup', resumeSoon);
      cn.addEventListener('pointercancel', resumeSoon);
      cn.addEventListener('touchend', resumeSoon, { passive: true });
      var rzTimer = 0;
      window.addEventListener('resize', function () {
        if (rzTimer) clearTimeout(rzTimer);
        rzTimer = setTimeout(function () { initNavMarquee(cn); }, 250);
      });
    }
    mq.pos = cn.scrollLeft >= mq.half ? cn.scrollLeft - mq.half : cn.scrollLeft;
    if (mq.raf) return;
    var SPEED = 30; // px per second — a slow, readable train pace
    function tick(ts) {
      mq.raf = requestAnimationFrame(tick);
      if (!mq.half) return;
      if (mq.last && !mq.paused && window.innerWidth <= 860) {
        mq.pos += SPEED * Math.min(100, ts - mq.last) / 1000;
        if (mq.pos >= mq.half) mq.pos -= mq.half;
        cn.scrollLeft = mq.pos;
      }
      mq.last = ts;
    }
    mq.raf = requestAnimationFrame(tick);
  }

  /* ── Desktop category bar: show only what fits; the rest go under "More" ──
     The bar never scrolls or clips on desktop. Recomputed on resize and after
     webfonts arrive (a font swap changes item widths). Mobile keeps its marquee. */
  var navFitTimer = 0;
  function fitCatNav() {
    var cn = el('catNav');
    if (!cn) return;
    var more = cn.querySelector('.nav-more');
    // Reset: unhide everything, empty the More panel
    Array.prototype.slice.call(cn.querySelectorAll('[data-navhide]')).forEach(function (n) {
      n.style.display = ''; n.removeAttribute('data-navhide');
    });
    if (more) { more.style.display = 'none'; var p0 = more.querySelector('.subdrop'); if (p0) p0.innerHTML = ''; }
    if (window.innerWidth < 861 || !more) return;
    var cs = getComputedStyle(cn);
    var avail = cn.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var GAP = 4;
    var items = Array.prototype.slice.call(cn.children).filter(function (n) { return n !== more && !n.hasAttribute('data-mqclone'); });
    var total = 0;
    items.forEach(function (n, i) { total += n.offsetWidth + (i ? GAP : 0); });
    if (total <= avail) return;
    more.style.display = '';
    var moreW = more.offsetWidth;
    var used = 0, overflow = [];
    items.forEach(function (n, i) {
      var w = n.offsetWidth + (i ? GAP : 0);
      if (i === 0 || used + w + GAP + moreW <= avail) used += w;
      else overflow.push(n);
    });
    if (!overflow.length) { more.style.display = 'none'; return; }
    var panel = more.querySelector('.subdrop');
    var ph = '';
    overflow.forEach(function (n) {
      n.style.display = 'none'; n.setAttribute('data-navhide', '1');
      var a = n.tagName === 'A' ? n : n.querySelector('a');
      if (!a) return;
      var id = a.getAttribute('data-catlink') || '';
      var subs = subsOf(id);
      ph += '<a href="/category?c=' + encodeURIComponent(id) + '"' + (subs.length ? ' class="sd-cat"' : '') + '>' + esc(a.textContent.replace('▾', '').trim()) + '</a>';
      subs.forEach(function (sm) {
        ph += '<a class="sd-sub" href="/category?c=' + encodeURIComponent(sm.id) + '">' + esc(sm.name) + '</a>';
      });
    });
    panel.innerHTML = ph;
  }
  window.addEventListener('resize', function () {
    if (navFitTimer) clearTimeout(navFitTimer);
    navFitTimer = setTimeout(fitCatNav, 200);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitCatNav(); });

  /* ── Apply config ── */
  function fillNav() {
    var cn = el('catNav');
    if (!cn) return;
    var onHome = location.pathname === '/' || location.pathname === '/index.html';
    function hrefFor(id) { return '/category?c=' + encodeURIComponent(id); }
    var h;
    if (!topCats().length) {
      // ক্যাটাগরি সিস্টেম নেই — গুড় সাইটের নির্দিষ্ট ন্যাভ লিংক
      h = '<a href="/">হোম</a><a href="/#products">আমাদের গুড়</a><a href="/#packages">বিশেষ প্যাকেজ</a><a href="/track">অর্ডার ট্র্যাক</a><a href="/about">আমাদের সম্পর্কে</a><a href="/contact">যোগাযোগ</a><a href="/account">অ্যাকাউন্ট</a>';
    } else {
      h = '<a href="' + hrefFor('offer') + '" data-catlink="offer">Hot Deals</a>';
      h += topCats().map(function (c) {
        var subs = subsOf(c.id);
        var link = '<a href="' + hrefFor(c.id) + '" data-catlink="' + esc(c.id) + '">' + esc(c.name) + (subs.length ? ' <span class="car">\u25be</span>' : '') + '</a>';
        if (!subs.length) return link;
        return '<span class="nitem">' + link + '<span class="subdrop">' + subs.map(function (sm) {
          return '<a href="' + hrefFor(sm.id) + '" data-catlink="' + esc(sm.id) + '">' + esc(sm.name) + '</a>';
        }).join('') + '</span></span>';
      }).join('');
      h += '<span class="nitem nav-more" style="display:none"><a href="#" data-navmore="1">More <span class="car">\u25be</span></a><span class="subdrop"></span></span>';
    }
    cn.innerHTML = h;
    wireCatLinks(cn);
    var nm = cn.querySelector('[data-navmore]');
    if (nm) nm.addEventListener('click', function (e) { e.preventDefault(); });
    fitCatNav();
    var mc = el('mCats');
    if (mc) {
      var mh;
      if (!topCats().length) {
        mh = '<a class="md-item" href="/">হোম</a><a class="md-item" href="/#products">আমাদের গুড়</a><a class="md-item" href="/#packages">বিশেষ প্যাকেজ</a><a class="md-item" href="/track">অর্ডার ট্র্যাক</a><a class="md-item" href="/about">আমাদের সম্পর্কে</a><a class="md-item" href="/contact">যোগাযোগ</a><a class="md-item" href="/account">অ্যাকাউন্ট</a>';
      } else {
        mh = '<a class="md-item" href="' + hrefFor('offer') + '" data-catlink="offer">Hot Deals</a>';
        mh += topCats().map(function (c) {
          var subs = subsOf(c.id);
          if (!subs.length) return '<a class="md-item" href="' + hrefFor(c.id) + '" data-catlink="' + esc(c.id) + '">' + esc(c.name) + '</a>';
          return '<div class="md-group"><button type="button" class="md-item md-toggle" aria-expanded="false"><span>' + esc(c.name) + '</span><svg class="md-chev" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
            '<div class="md-subs" hidden>' +
            '<a class="md-item md-sub" href="' + hrefFor(c.id) + '" data-catlink="' + esc(c.id) + '">All ' + esc(c.name) + '</a>' +
            subs.map(function (sm) { return '<a class="md-item md-sub" href="' + hrefFor(sm.id) + '" data-catlink="' + esc(sm.id) + '">' + esc(sm.name) + '</a>'; }).join('') +
            '</div></div>';
        }).join('');
      }
      mc.innerHTML = mh;
      wireCatLinks(mc);
      mc.querySelectorAll('.md-toggle').forEach(function (t) {
        t.addEventListener('click', function () {
          var subs = t.parentElement.querySelector('.md-subs');
          var open = subs.hidden;
          subs.hidden = !open;
          t.setAttribute('aria-expanded', open ? 'true' : 'false');
          t.classList.toggle('open', open);
        });
      });
    }
    initNavMarquee(cn);
  }
  function applyConfig() {
    applyTheme(CFG.theme);
    var stc = el('secTitleCat'); if (stc && CFG.secTitleCategories) stc.textContent = CFG.secTitleCategories;
    var stt = el('secTitleTop'); if (stt && CFG.secTitleTopselling) stt.textContent = CFG.secTitleTopselling;
    var stj = el('secTitleJfy'); if (stj && CFG.secTitleJustforyou) stj.textContent = CFG.secTitleJustforyou;
    var hov = el('heroOverlay');
    if (hov) {
      if (CFG.heroHeadline) {
        el('heroHeadline').textContent = CFG.heroHeadline;
        var cta = el('heroCta');
        cta.textContent = CFG.heroCtaText || 'Shop Now';
        cta.href = CFG.heroCtaLink || '#products';
        hov.hidden = false;
      } else hov.hidden = true;
    }
    var fc = el('footCats');
    if (fc) fc.innerHTML = topCats().map(function (c) { return '<a href="/category?c=' + esc(c.id) + '">' + esc(c.name) + '</a>'; }).join('');
    if (location.pathname === '/') document.title = CFG.shopName + ' — Online Shop';
    var ann = el('annBar');
    if (ann) { ann.hidden = !CFG.announcement; ann.textContent = CFG.announcement || ''; }
    var logo = el('logoTxt');
    if (logo) {
      if (CFG.hasLogo) {
        logo.innerHTML = '<img class="logoimg" src="/api/logo" alt="' + esc(CFG.shopName || '') + '">';
        var fav = document.querySelector('link[rel="icon"]');
        if (fav) fav.href = '/api/logo';
      } else {
        var parts = String(CFG.shopName || '').split(' ');
        logo.innerHTML = parts.length > 1
          ? esc(parts.slice(0, -1).join(' ')) + ' <span>' + esc(parts[parts.length - 1]) + '</span>'
          : esc(CFG.shopName || '');
      }
    }
    var lt = el('logoTag');
    if (lt) lt.textContent = CFG.tagline || '';
    var cf = el('chatFloat');
    if (cf) {
      if (CFG.messenger) cf.href = 'https://m.me/' + String(CFG.messenger).replace(/^https?:\/\/m\.me\//, '').replace(/^\//, '');
      else if (CFG.whatsapp) cf.href = 'https://wa.me/' + String(CFG.whatsapp).replace(/\D/g, '');
      else cf.hidden = true;
    }
    var mmCall = el('mmCall');
    if (mmCall) mmCall.setAttribute('href', 'tel:' + String(CFG.phoneDisplay || '').replace(/[^0-9+]/g, ''));
    var mmWa = el('mmWa');
    if (mmWa) mmWa.setAttribute('href', 'https://wa.me/' + String(CFG.whatsapp || '').replace(/\D/g, ''));
    var accWa = el('accWaBtn');
    if (accWa) accWa.setAttribute('href', 'https://wa.me/' + String(CFG.supportWhatsapp || CFG.whatsapp || '').replace(/\D/g, ''));
    fillNav();
    if (el('catPage')) initCategoryPage();
    var fn = el('footShopName');
    if (fn) {
      if (CFG.hasLogo) {
        fn.innerHTML = '<img class="logoimg flogoimg" src="/api/logo" alt="' + esc(CFG.shopName || '') + '">';
      } else {
        var parts2 = String(CFG.shopName || '').split(' ');
        fn.innerHTML = parts2.length > 1
          ? esc(parts2.slice(0, -1).join(' ')) + ' <span>' + esc(parts2[parts2.length - 1]) + '</span>'
          : esc(CFG.shopName || '');
      }
    }
    var ft = el('footTagline'); if (ft) ft.textContent = CFG.tagline || '';
    var fc = el('footContact');
    if (fc) fc.innerHTML = (CFG.address ? '📍 ' + esc(CFG.address) + '<br>' : '') + (CFG.phoneDisplay ? '📞 Call: ' + esc(CFG.phoneDisplay) + '<br>' : '') + (CFG.email ? '✉️ ' + esc(CFG.email) : '');
    var soc = el('footSocial');
    if (soc) {
      var h = '';
      if (CFG.facebookUrl) h += '<a href="' + esc(CFG.facebookUrl) + '" target="_blank" rel="noopener" aria-label="Facebook">📘</a>';
      if (CFG.instagramUrl) h += '<a href="' + esc(CFG.instagramUrl) + '" target="_blank" rel="noopener" aria-label="Instagram">📸</a>';
      if (CFG.youtubeUrl) h += '<a href="' + esc(CFG.youtubeUrl) + '" target="_blank" rel="noopener" aria-label="YouTube">▶️</a>';
      soc.innerHTML = h;
    }
    var cp = el('footCopy');
    if (cp) cp.textContent = '© ' + new Date().getFullYear() + ' ' + CFG.shopName + '. All rights reserved.';
    var fq = el('footQuickTitle'); if (fq && CFG.footerQuickTitle) fq.textContent = CFG.footerQuickTitle;
    var fi = el('footImpTitle'); if (fi && CFG.footerImpTitle) fi.textContent = CFG.footerImpTitle;
    maybeShowPopup();
  }

  /* ── Product detail page ── */
  var pdState = { p: null, qty: 1, size: '', color: '', vars: {}, bound: false };
  function pdKey() { return cartKey({ id: pdState.p.id, size: pdState.size || '', color: pdState.color || '', vars: pdState.vars || {} }); }
  // vars থেকে পুরনো size/color মিরর — কার্ট/অর্ডারের বাকি ফ্লো আগের মতোই চলে
  function syncPdLegacy() {
    pdState.size = ''; pdState.color = '';
    Object.keys(pdState.vars || {}).forEach(function (k) {
      if (isSizeName(k)) pdState.size = pdState.vars[k];
      else if (isColorName(k)) pdState.color = pdState.vars[k];
    });
  }
  function pdCartLine() {
    if (!pdState.p) return null;
    var k = pdKey();
    return getCart().filter(function (i) { return cartKey(i) === k; })[0] || null;
  }
  // If this product (with the chosen size/colour) is already in the cart, the PDP
  // quantity starts from the cart quantity — and every change updates the cart live.
  function pdLoadQty() {
    var line = pdCartLine();
    pdState.qty = line ? line.qty : 1;
    var qi = el('qtyInput');
    if (qi) qi.value = String(pdState.qty);
  }
  function pdSetQty(v) {
    pdState.qty = Math.max(1, Math.min(20, v));
    var qi = el('qtyInput');
    if (qi) qi.value = String(pdState.qty);
    var line = pdCartLine();
    if (line && line.qty !== pdState.qty) {
      var k = pdKey();
      setCart(getCart().map(function (i) {
        return cartKey(i) === k ? { id: i.id, name: i.name, price: i.price, image: i.image, qty: pdState.qty, size: i.size, color: i.color, vars: i.vars || {} } : i;
      }));
    }
  }
  function syncPdButton() {
    var btn = el('pdAdd');
    if (!btn || !pdState.p) return;
    var key = pdKey();
    var inCart = getCart().some(function (i) { return cartKey(i) === key; });
    btn.textContent = inCart ? 'REMOVE FROM CART' : 'ADD TO CART';
    btn.classList.toggle('remove', inCart);
  }
  function setMetaDesc(txt) {
    var m = document.querySelector('meta[name="description"]');
    if (!txt) { if (m) m.remove(); return; }
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'description'); document.head.appendChild(m); }
    m.setAttribute('content', txt);
  }
  function initProductPage() {
    if (!el('pdWrap')) return;
    var id = new URLSearchParams(location.search).get('id');
    var p = PRODUCTS.filter(function (x) { return x.id === id; })[0];
    if (!p) { el('pdName').textContent = 'Product not found'; return; }
    pdState.p = p;
    pdState.qty = 1;
    trackEv('view', [{ id: p.id, name: p.name, price: p.price, qty: 1 }], p.price);
    // SEO: অ্যাডমিনের Product SEO-তে সেট করা টাইটল/বিবরণ থাকলে সেটাই, না থাকলে নাম/বিবরণ
    document.title = (p.seoTitle && p.seoTitle.trim()) ? p.seoTitle.trim() : p.name + ' — ' + CFG.shopName;
    setMetaDesc((p.seoDesc && p.seoDesc.trim()) ? p.seoDesc.trim() : String(p.description || '').slice(0, 160));
    el('pdCat').textContent = 'Home / ' + catName(p.categoryId);
    el('pdName').textContent = p.name;
    // Rating summary comes from the same reviews shown in the Reviews tab — never a fake (0)
    var pdAvg = Math.round(p.ratingAvg || 0);
    var pdStarsHtml = '';
    for (var si = 0; si < 5; si++) pdStarsHtml += si < pdAvg ? '★' : '☆';
    el('pdStars').innerHTML = (p.ratingCount || 0) > 0 ? pdStarsHtml + ' <span>(' + p.ratingCount + (p.ratingCount === 1 ? ' review' : ' reviews') + ')</span>' : '<span>No reviews yet</span>';
    var off = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    el('pdPrice').innerHTML = '<b>' + taka(p.price) + (p.unitLabel ? '<small class="perkg">/' + esc(p.unitLabel) + '</small>' : '') + '</b>' + (off ? '<del>' + taka(p.oldPrice) + '</del><span class="savepill">Save ' + taka(p.oldPrice - p.price) + '</span>' : '');
    el('pdStock').innerHTML = p.stock > 0 ? '<span style="color:#2E7D32;font-weight:700">✓ In Stock</span>' : '<span style="color:#B03A3A;font-weight:700">Stock Out</span>';
    el('pdDesc').textContent = p.description || '';
    var imgs = p.images && p.images.length ? p.images : [''];
    var mainImg = el('pdImg');
    var vid = el('pdVideo');
    var hasVideo = !!p.video;
    function showVideo() {
      if (!vid) return;
      mainImg.hidden = true;
      vid.hidden = false;
      var pr = vid.play && vid.play();
      if (pr && pr.catch) pr.catch(function () {});
    }
    function showImage(src) {
      if (vid) { try { vid.pause(); } catch (e) {} vid.hidden = true; }
      mainImg.hidden = false;
      if (src) mainImg.src = src;
    }
    if (hasVideo && vid) {
      vid.src = p.video;
      if (imgs[0]) vid.poster = imgs[0];
      showVideo();
    } else {
      if (vid) vid.hidden = true;
      mainImg.src = imgs[0];
    }
    var th = el('pdThumbs');
    var thHtml = '';
    if (hasVideo) thHtml += '<span class="vth on" data-vid="1"><img src="' + esc(imgs[0]) + '" alt=""><i>▶ Video</i></span>';
    thHtml += imgs.map(function (src, i) { return '<img src="' + esc(src) + '" data-th="' + i + '" class="' + (!hasVideo && i === 0 ? 'on' : '') + '" alt="">'; }).join('');
    th.innerHTML = thHtml;
    function markOn(node) {
      th.querySelectorAll('img, .vth').forEach(function (x) { x.classList.remove('on'); });
      if (node) node.classList.add('on');
    }
    var vth = th.querySelector('[data-vid]');
    if (vth) vth.addEventListener('click', function () { showVideo(); markOn(vth); });
    th.querySelectorAll('[data-th]').forEach(function (im) {
      im.addEventListener('click', function () {
        showImage(imgs[+im.getAttribute('data-th')]);
        markOn(im);
      });
    });
    // ভেরিয়েন্ট গ্রুপগুলো — প্রতিটার নিজের নাম লেবেল হয়ে আসে, প্রথম মান ডিফল্ট সিলেক্ট
    pdState.vars = {};
    var vgroups = effVariants(p);
    var vwrap = el('pdVariants');
    if (vwrap) {
      vwrap.innerHTML = vgroups.map(function (g, gi) {
        return '<div class="optgroup"><label>' + esc(g.name) + '</label><div class="optrow" data-vrow="' + gi + '">' +
          g.values.map(function (o, i) { return '<button type="button" class="opt' + (i === 0 ? ' on' : '') + '" data-o="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') +
          '</div></div>';
      }).join('');
      vgroups.forEach(function (g, gi) {
        pdState.vars[g.name] = g.values[0];
        var row = vwrap.querySelector('[data-vrow="' + gi + '"]');
        if (!row) return;
        row.querySelectorAll('[data-o]').forEach(function (b) {
          b.addEventListener('click', function () {
            row.querySelectorAll('.opt').forEach(function (x) { x.classList.remove('on'); });
            b.classList.add('on');
            pdState.vars[g.name] = b.getAttribute('data-o');
            syncPdLegacy();
            pdLoadQty();
            syncPdButton();
          });
        });
      });
    }
    syncPdLegacy();
    // WhatsApp / Call button
    var wa = el('pdWa');
    if (wa) wa.href = 'https://wa.me/' + (CFG.whatsapp || '') + '?text=' + encodeURIComponent('I want to buy this product: ' + p.name + ' (' + taka(p.price) + ')');
    var call = el('pdCall');
    if (call) call.href = 'tel:' + String(CFG.phoneDisplay || CFG.whatsapp || '').replace(/[^\d+]/g, '');
    el('qtyInput').value = '1';
    pdLoadQty();
    if (!pdState.bound) {
      pdState.bound = true;
      el('qtyMinus').addEventListener('click', function () { pdSetQty(pdState.qty - 1); });
      el('qtyPlus').addEventListener('click', function () { pdSetQty(pdState.qty + 1); });
      el('qtyInput').addEventListener('change', function () {
        var v = parseInt(el('qtyInput').value, 10);
        pdSetQty(isNaN(v) ? 1 : v);
      });
      el('pdAdd').addEventListener('click', function () {
        if (!pdState.p) return;
        var key = pdKey();
        if (getCart().some(function (i) { return cartKey(i) === key; })) removeLine(key);
        else addToCart(pdState.p, pdState.qty, pdState.size, pdState.color, false, el('pdImg'), pdState.vars);
        syncPdButton();
      });
      el('pdBuy').addEventListener('click', function () {
        if (!pdState.p) return;
        addToCart(pdState.p, pdState.qty, pdState.size, pdState.color, true, null, pdState.vars);
        location.href = '/checkout';
      });
      document.querySelectorAll('.tabbtn').forEach(function (b) {
        b.addEventListener('click', function () {
          document.querySelectorAll('.tabbtn').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          el('tabDesc').hidden = b.getAttribute('data-tab') !== 'desc';
          el('tabReviews').hidden = b.getAttribute('data-tab') !== 'rev';
        });
      });
    }
    // Reviews tab — this product's real customer reviews (from verified purchases)
    var tr = el('tabReviews');
    if (tr) {
      tr.innerHTML = '<p class="mut">Loading reviews…</p>';
      api('/api/reviews?product=' + encodeURIComponent(p.id)).then(function (res) {
        if (!res.ok || !res.data.ok) { tr.innerHTML = '<p class="mut">No reviews yet.</p>'; return; }
        var rows = res.data.reviews || [];
        if (res.data.count > 0) {
          var avg = Math.round(res.data.average || 0);
          var sh = '';
          for (var i = 0; i < 5; i++) sh += i < avg ? '★' : '☆';
          el('pdStars').innerHTML = sh + ' <span>(' + res.data.count + (res.data.count === 1 ? ' review' : ' reviews') + ')</span>';
        }
        tr.innerHTML = rows.length ? rows.map(function (r) {
          var stars = '';
          for (var i = 0; i < 5; i++) stars += i < (r.rating || 5) ? '★' : '☆';
          return '<div class="treview"><div class="travatar">' + (r.avatar ? '<img src="' + esc(r.avatar) + '" alt="">' : '<span>' + esc((r.name || '?').trim().charAt(0).toUpperCase()) + '</span>') + '</div><div class="trbody"><div class="pstars">' + stars + '</div>' + (r.text ? '<p style="margin:4px 0">' + esc(r.text) + '</p>' : '') + '<b>' + esc(r.name) + '</b> <small style="color:var(--brand);font-weight:600">Verified Buyer</small> <small class="mut">' + esc(String(r.createdAt || '').slice(0, 10)) + '</small></div></div>';
        }).join('') : '<p class="mut">No reviews yet — this product has not been reviewed by a customer.</p>';
      }).catch(function () { tr.innerHTML = '<p class="mut">No reviews yet.</p>'; });
    }
    syncPdButton();
    var rel = PRODUCTS.filter(function (x) { return x.id !== p.id && x.categoryId === p.categoryId; })
      .concat(PRODUCTS.filter(function (x) { return x.id !== p.id && x.categoryId !== p.categoryId; })).slice(0, 5);
    el('relatedGrid').innerHTML = rel.map(cardHtml).join('');
    el('relatedGrid').classList.add('g5');
    wireAddButtons(el('relatedGrid'));
  }

  /* ── Cart page ── */
  function renderCartPage() {
    var body = el('cartPageBody');
    if (!body) return;
    var cart = getCart();
    el('cartPageWrap').hidden = !cart.length;
    el('cartPageEmpty').hidden = !!cart.length;
    body.innerHTML = cart.map(function (i) {
      var k = esc(cartKey(i));
      return '<tr><td><div style="display:flex;gap:12px;align-items:center">' +
        (i.image ? '<img src="' + esc(i.image) + '" style="width:56px;height:56px;object-fit:cover;border-radius:8px" alt="">' : '') +
        '<div><b>' + esc(i.name) + '</b>' + (hasVars(i) ? '<div class="mut sm">' + esc(varText(i)) + '</div>' : '') + '</div></div></td>' +
        '<td>' + taka(i.price) + '</td>' +
        '<td><div class="qty"><button data-dec="' + k + '">−</button><input value="' + i.qty + '" readonly><button data-inc="' + k + '">+</button></div></td>' +
        '<td><b>' + taka(i.price * i.qty) + '</b></td>' +
        '<td><button class="rm" data-rm="' + k + '" style="background:none;border:none;color:#B03A3A;cursor:pointer">✕</button></td></tr>';
    }).join('');
    el('cartPageTotal').textContent = taka(cartSubtotal());
    body.querySelectorAll('[data-inc]').forEach(function (b) {
      b.addEventListener('click', function () { changeQty(b.getAttribute('data-inc'), 1); });
    });
    body.querySelectorAll('[data-dec]').forEach(function (b) {
      b.addEventListener('click', function () { changeQty(b.getAttribute('data-dec'), -1); });
    });
    body.querySelectorAll('[data-rm]').forEach(function (b) {
      b.addEventListener('click', function () { removeLine(b.getAttribute('data-rm')); });
    });
  }

  /* ── Checkout ── */
  var coZone = 'inside';
  var coMethod = 'cod';
  var coCoupon = { code: '', percent: 0 };
  function couponDiscount() {
    if (!coCoupon.code) return 0;
    if (coCoupon.type === 'fixed') return Math.min(coCoupon.value || 0, cartSubtotal());
    if (!coCoupon.percent) return 0;
    return Math.round((cartSubtotal() * coCoupon.percent) / 100);
  }
  function deliveryCharge() {
    // ডেলিভারি চার্জ — ক্রেতার বাছাই করা জোন অনুযায়ী (সার্ভারও একই নিয়মে হিসাব করে)
    return coZone === 'inside' ? CFG.deliveryInside : CFG.deliveryOutside;
  }
  function renderCheckoutSummary() {
    var box = el('coItems');
    if (!box) return;
    var cart = getCart();
    if (cart.length && !window.__coTracked) {
      window.__coTracked = true;
      trackEv('checkout', cart, cartSubtotal());
    }
    box.innerHTML = cart.map(function (i) {
      var k = esc(cartKey(i));
      return '<div class="co-item">' +
        (i.image ? '<img src="' + esc(i.image) + '" alt="">' : '<span style="font-size:1.6rem">🛍️</span>') +
        '<div><div class="cn">' + esc(i.name) + '</div>' +
        (hasVars(i) ? '<div class="dv sm mut">' + esc(varText(i)) + '</div>' : '') +
        '<span class="qtymini"><button data-dec="' + k + '" aria-label="Decrease">−</button><span>' + i.qty + '</span><button data-inc="' + k + '" aria-label="Increase">+</button></span></div>' +
        '<div style="text-align:right"><b>' + taka(i.price * i.qty) + '</b><br><button class="drm" data-rm="' + k + '" aria-label="Remove item" title="Remove item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.5 7l.8 12.2A2 2 0 0 0 9.3 21h5.4a2 2 0 0 0 2-1.8L17.5 7"/><path d="M10 11v6M14 11v6"/></svg></button></div></div>';
    }).join('') || '<p class="mut">Your cart is empty.</p>';
    box.querySelectorAll('[data-inc]').forEach(function (b) { b.addEventListener('click', function () { changeQty(b.getAttribute('data-inc'), 1); }); });
    box.querySelectorAll('[data-dec]').forEach(function (b) { b.addEventListener('click', function () { changeQty(b.getAttribute('data-dec'), -1); }); });
    box.querySelectorAll('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { removeLine(b.getAttribute('data-rm')); }); });
    var d = deliveryCharge();
    var disc = couponDiscount();
    el('coSubtotal').textContent = taka(cartSubtotal());
    var dr = el('coDiscRow');
    if (dr) { dr.hidden = disc <= 0; el('coDiscount').textContent = '−' + taka(disc); }
    el('coDelivery').textContent = taka(d);
    var dl = el('coDelLabel');
    if (dl) dl.textContent = 'Delivery cost (' + (coZone === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka') + ')';
    el('coTotal').textContent = taka(cartSubtotal() - disc + d);
    var num = el('payNumber');
    if (num) num.textContent = coMethod === 'bkash' ? CFG.bkashNo : CFG.nagadNo;
    // Gateway state comes from the live config — it can arrive after the first render
    var bon = el('bkashOptName');
    if (bon) bon.textContent = gwOn() ? 'Bkash — Pay Now' : 'Bkash';
    var non = el('nagadOptName');
    if (non) non.textContent = ngOn() ? 'Nagad — Pay Now' : 'Nagad';
    if (coMethod === 'bkash') {
      el('payFields').hidden = gwOn();
      el('coSubmit').textContent = gwOn() ? 'PAY WITH BKASH' : 'PLACE ORDER';
    }
    if (coMethod === 'nagad') {
      el('payFields').hidden = ngOn();
      el('coSubmit').textContent = ngOn() ? 'PAY WITH NAGAD' : 'PLACE ORDER';
    }
  }
  function gwOn() { return !!CFG.bkashGateway; }
  function ngOn() { return !!CFG.nagadGateway; }
  function initCheckout() {
    if (!el('coItems')) return;
    if (!getCart().length) { el('coForm').style.display = 'none'; var ce = el('coEmpty'); if (ce) ce.hidden = false; return; }
    renderCheckoutSummary();
    var dist = el('coDistrict');
    var thanaSel = el('coThana');
    // District → thana cascade — searchable comboboxes (all 64 districts, Bangla names; data in /js/bd-areas.js, checkout page only)
    var distCombo = null, thanaCombo = null;
    function applyDistrict(d, keepThana) {
      // ডেলিভারি জোন জেলা থেকেই অটো: ঢাকা = ভিতরে, বাকি সব = বাইরে (আলাদা জোন বাছাই নেই)
      coZone = d === 'ঢাকা' ? 'inside' : 'outside';
      var subs = (window.BD_AREAS && window.BD_AREAS[d]) || [];
      if (thanaCombo) {
        thanaCombo.setOptions(subs);
        thanaCombo.setValue(keepThana && subs.indexOf(keepThana) !== -1 ? keepThana : '');
        thanaCombo.setDisabled(!subs.length);
      }
      renderCheckoutSummary();
    }
    if (window.AreaCombo && window.BD_AREAS && el('coDistrictBox') && el('coThanaBox')) {
      thanaCombo = AreaCombo(el('coThanaBox'), { placeholder: 'Select Thana', emptyText: 'No thana found' });
      distCombo = AreaCombo(el('coDistrictBox'), {
        placeholder: 'Select District', emptyText: 'No district found',
        onPick: function (d) { applyDistrict(d, ''); }
      });
      distCombo.setOptions(Object.keys(window.BD_AREAS));
      thanaCombo.setDisabled(true);
    }
    // Signed-in customers: prefill the form from the default saved address
    api('/api/customer/addresses').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var all = res.data.addresses || [];
      var def = all.filter(function (a) { return a.isDefault; })[0] || all[0];
      if (!def) return;
      var nf = el('coName'), pf2 = el('coPhone'), af = el('coAddress');
      if (nf && !nf.value) nf.value = def.name;
      if (pf2 && !pf2.value) pf2.value = def.phone;
      if (af && !af.value) af.value = def.address;
      if (distCombo && def.district && window.BD_AREAS && window.BD_AREAS[def.district]) {
        distCombo.setValue(def.district);
        applyDistrict(def.district, def.thana || '');
      }
    }).catch(function () {});
    if (CFG.payMethods) {
      document.querySelectorAll('.payopt').forEach(function (o) {
        var m = o.getAttribute('data-method');
        if (CFG.payMethods[m] === false) o.style.display = 'none';
      });
      var selOpt = document.querySelector('.payopt.on');
      if (selOpt && selOpt.style.display === 'none') {
        var firstVisible = document.querySelector('.payopt:not([style*="none"])');
        if (firstVisible) firstVisible.click();
      }
    }
    document.querySelectorAll('.payopt').forEach(function (o) {
      o.addEventListener('click', function () {
        document.querySelectorAll('.payopt').forEach(function (x) { x.classList.remove('on'); });
        o.classList.add('on');
        o.querySelector('input').checked = true;
        coMethod = o.getAttribute('data-method');
        el('payFields').hidden = coMethod === 'cod' || (gwOn() && coMethod === 'bkash') || (ngOn() && coMethod === 'nagad');
        el('coSubmit').textContent = (gwOn() && coMethod === 'bkash') ? 'PAY WITH BKASH' : (ngOn() && coMethod === 'nagad') ? 'PAY WITH NAGAD' : 'PLACE ORDER';
        renderCheckoutSummary();
      });
    });
    var cnb = el('copyNumBtn');
    if (cnb) cnb.addEventListener('click', function () {
      var num = coMethod === 'bkash' ? CFG.bkashNo : CFG.nagadNo;
      if (navigator.clipboard) navigator.clipboard.writeText(String(num).replace(/[^\d]/g, ''));
      toast('Number copied ✓');
    });
    // Coupon apply — validated by the server, discount shows in the summary at once
    var capply = el('couponApply');
    if (capply) capply.addEventListener('click', function () {
      var code = el('coCoupon').value.trim().toUpperCase();
      var cm = el('couponMsg');
      if (!code) { cm.style.color = '#B03A3A'; cm.textContent = 'Enter a coupon code first.'; return; }
      cm.style.color = '#5C6B62'; cm.textContent = 'Checking…';
      api('/api/orders/coupon', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: code, subtotal: cartSubtotal() }) })
        .then(function (res) {
          if (res.ok && res.data.ok) {
            coCoupon = { code: code, percent: res.data.percent || 0, type: res.data.type || "percent", value: res.data.value || 0 };
            cm.style.color = '#2E7D32'; cm.textContent = 'Coupon applied — ' + res.data.percent + '% off.';
          } else {
            coCoupon = { code: '', percent: 0 };
            cm.style.color = '#B03A3A'; cm.textContent = (res.data && res.data.message) || 'This coupon code is not valid.';
          }
          renderCheckoutSummary();
        })
        .catch(function () { cm.style.color = '#B03A3A'; cm.textContent = 'Could not check the coupon — try again.'; });
    });
    // Order note character counter (0/90)
    var cnote = el('coNote');
    if (cnote) cnote.addEventListener('input', function () {
      var nc = el('noteCount');
      if (nc) nc.textContent = cnote.value.length + '/90';
    });
    // Typing in a field clears its error highlight
    ['coName', 'coPhone', 'coAddress', 'coSender', 'coTrx'].forEach(function (id) {
      var f = el(id);
      if (f) f.addEventListener('input', function () { f.classList.remove('invalid'); });
    });
    var cterms = el('coTerms');
    if (cterms) cterms.addEventListener('change', function () {
      var lab = cterms.closest('.checkline');
      if (lab) lab.classList.remove('invalid');
    });
    el('coSubmit').addEventListener('click', function () {
      var msg = el('coMsg');
      function markInvalid(input, text) {
        if (input) { input.classList.add('invalid'); input.focus(); input.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        msg.style.color = '#B03A3A'; msg.textContent = text;
        return null;
      }
      function validPhone(v) {
        var d = String(v || '').replace(/\D/g, '');
        if (d.length === 13 && d.indexOf('880') === 0) d = d.slice(2);
        return /^01\d{9}$/.test(d);
      }
      // Validate everything up front — the button never enters its busy state on a bad form
      var nameF = el('coName'), phoneF = el('coPhone'), addrF = el('coAddress');
      if (nameF.value.trim().length < 3) return markInvalid(nameF, 'Please enter your full name.');
      if (!validPhone(phoneF.value)) return markInvalid(phoneF, 'Please enter a valid mobile number (01XXXXXXXXX).');
      if (addrF.value.trim().length < 8) return markInvalid(addrF, 'Please enter your full address.');
      var distF = el('coDistrict'), thanaF = el('coThana');
      if (distF && !distF.value) return markInvalid(el('coDistrictBtn') || distF, 'Please select your district.');
      if (thanaF && !thanaF.value) return markInvalid(el('coThanaBtn') || thanaF, 'Please select your thana.');
      if (coMethod !== 'cod' && !(gwOn() && coMethod === 'bkash') && !(ngOn() && coMethod === 'nagad')) {
        var sF = el('coSender'), tF = el('coTrx');
        if (!validPhone(sF.value)) return markInvalid(sF, 'Enter the number you sent the money from.');
        if (tF.value.trim().length < 6) return markInvalid(tF, 'Enter the transaction ID (TrxID).');
      }
      if (cterms && !cterms.checked) {
        var lab2 = cterms.closest('.checkline');
        if (lab2) { lab2.classList.add('invalid'); lab2.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        msg.style.color = '#B03A3A'; msg.textContent = 'Please agree to the order terms to continue.';
        return;
      }
      var district = el('coDistrict') ? el('coDistrict').value : '';
      var thana = el('coThana') ? el('coThana').value.trim() : '';
      var email = el('coEmail') ? el('coEmail').value.trim() : '';
      var noteText = cnote ? cnote.value.trim() : '';
      var address = [addrF.value.trim(), thana, district].filter(Boolean).join(', ');
      var payload = {
        name: nameF.value, phone: phoneF.value, address: address, district: district, thana: thana,
        note: [noteText, email ? 'Email: ' + email : ''].filter(Boolean).join(' | '), zone: coZone, paymentMethod: coMethod,
        senderNo: el('coSender').value, trxId: el('coTrx').value,
        couponCode: coCoupon.code || '',
        fbp: cookieVal('_fbp'), fbc: cookieVal('_fbc'),
        items: getCart().map(function (i) { return { id: i.id, qty: i.qty, size: i.size, color: i.color, vars: i.vars || {} }; }),
      };
      var btn = el('coSubmit');
      btn.disabled = true;
      msg.style.color = '#5C6B62'; msg.textContent = 'Placing your order…';
      api('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (res) {
          if (res.ok && res.data.ok) {
            trackEv('purchase', getCart(), res.data.total, res.data.orderNo);
            setCart([]);
            if (gwOn() && coMethod === 'bkash') {
              msg.style.color = '#5C6B62'; msg.textContent = 'Redirecting to bKash…';
              api('/api/payments/bkash/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderNo: res.data.orderNo }) })
                .then(function (r2) {
                  if (r2.ok && r2.data.ok && r2.data.bkashURL) { location.href = r2.data.bkashURL; return; }
                  throw new Error('no url');
                })
                .catch(function () {
                  el('coForm').style.display = 'none';
                  el('coSuccess').hidden = false;
                  el('okOrderNo').textContent = res.data.orderNo;
                  var pn = el('okPayNote');
                  if (pn) { pn.hidden = false; pn.textContent = 'Online payment could not be started. Your order is saved — please Send Money to ' + CFG.bkashNo + ' and tell us your order number, or call us to complete the payment.'; }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                });
              return;
            }
            if (ngOn() && coMethod === 'nagad') {
              msg.style.color = '#5C6B62'; msg.textContent = 'Redirecting to Nagad…';
              api('/api/payments/nagad/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderNo: res.data.orderNo }) })
                .then(function (r2) {
                  if (r2.ok && r2.data.ok && r2.data.nagadURL) { location.href = r2.data.nagadURL; return; }
                  throw new Error('no url');
                })
                .catch(function () {
                  el('coForm').style.display = 'none';
                  el('coSuccess').hidden = false;
                  el('okOrderNo').textContent = res.data.orderNo;
                  var pn2 = el('okPayNote');
                  if (pn2) { pn2.hidden = false; pn2.textContent = 'Online payment could not be started. Your order is saved — please Send Money to ' + CFG.nagadNo + ' and tell us your order number, or call us to complete the payment.'; }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                });
              return;
            }
            el('coForm').style.display = 'none';
            el('coSuccess').hidden = false;
            el('okOrderNo').textContent = res.data.orderNo;
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            msg.style.color = '#B03A3A';
            msg.textContent = (res.data && res.data.message) || 'Could not place the order — please try again.';
            btn.disabled = false;
          }
        })
        .catch(function () {
          msg.style.color = '#B03A3A'; msg.textContent = 'Could not reach the server — please try again.';
          btn.disabled = false;
        });
    });
  }

  /* ── Tracking ── */
  /* কুরিয়ারের লাইভ স্ট্যাটাস থেকে যাত্রার ধাপ (টাইমলাইন) — Cancelled/Returned/On Hold ধাপ নয়, সরাসরি লেখা হিসেবে যাবে */
  function courierStageIdx(status) {
    var s = ' ' + String(status || '').toLowerCase().replace(/_/g, ' ') + ' ';
    if (/cancel/.test(s) || /return/.test(s) || /hold/.test(s)) return -1;
    if (/out for delivery|ready for delivery/.test(s)) return 3;
    if (/delivered/.test(s)) return 4;
    if (/transit|on the way/.test(s)) return 2;
    if (/picked|collected/.test(s)) return 1;
    if (/pending|pickup|request|accepted|created|booked|review/.test(s)) return 0;
    return -2;
  }
  function trackCardHtml(o) {
    var stCls = o.status === 'Delivered' ? 'ok' : (o.status === 'Cancelled' ? 'bad' : (o.status === 'Returned' ? 'ret' : (o.status === 'Confirmed' ? 'info' : 'wait')));
    var head = '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">' +
      '<b class="mono">' + esc(o.orderNo) + '</b><span class="st ' + stCls + '">' + esc(o.status) + '</span></div>';
    var body = '<p class="sm mut" style="margin-top:8px">' + o.items.map(function (i) { return esc(i.name) + ' × ' + bn(i.qty); }).join(', ') + '</p>' +
      '<p style="margin-top:4px">Total: <b>' + taka(o.total) + '</b></p>';
    var courierHtml = '';
    if (o.consignmentId) {
      var cName = o.courier === 'steadfast' ? 'Steadfast' : 'Pathao';
      var cStage = courierStageIdx(o.courierStatus);
      var courierSteps = '';
      if (cStage >= 0) {
        var cLabels = ['Pending', 'Picked', 'In Transit', 'Out for Delivery', 'Delivered'];
        courierSteps = '<div class="steps" style="margin:12px 0 2px">' + cLabels.map(function (lab, i) {
          return '<div class="step' + (i <= cStage ? ' done' : '') + (i === cStage ? ' now' : '') + '">' + lab + '</div>';
        }).join('') + '</div>';
      }
      courierHtml = '<div style="margin-top:12px;padding:10px 12px;border:1px dashed #C9BFA8;border-radius:10px">' +
        '<p class="sm" style="margin:0">🚚 Courier: <b>' + cName + '</b></p>' +
        '<p class="sm mut" style="margin:4px 0 0">Consignment: <span class="mono">' + esc(o.consignmentId) + '</span></p>' +
        (o.courierStatus ? '<p class="sm" style="margin:4px 0 0">Delivery Status: <b>' + esc(o.courierStatus) + '</b></p>' : '') +
        courierSteps +
        '</div>';
    }
    if (o.status === 'Cancelled') {
      return '<div class="card">' + head + '<p class="sm" style="margin-top:10px;color:#B03A3A">This order was cancelled. If you paid in advance, we will contact you about a refund.</p>' + courierHtml + body + '</div>';
    }
    if (o.status === 'Returned') {
      return '<div class="card">' + head + '<p class="sm" style="margin-top:10px;color:#6D28A8">This order was returned. If you paid in advance, we will contact you about a refund.</p>' + courierHtml + body + '</div>';
    }
    var idx = o.status === 'Delivered' ? 2 : (o.status === 'Confirmed' ? 1 : 0);
    var labels = ['Order Placed', 'Confirmed', 'Delivered'];
    var steps = '<div class="steps">' + labels.map(function (lab, i) {
      return '<div class="step' + (i <= idx ? ' done' : '') + (i === idx ? ' now' : '') + '">' + lab + '</div>';
    }).join('') + '</div>';
    return '<div class="card">' + head + steps + courierHtml + body + '</div>';
  }
  function initTrack() {
    var form = el('trackForm');
    if (!form) return;
    var params = new URLSearchParams(location.search);
    var oParam = params.get('o');
    if (oParam && el('trackOrderNo')) el('trackOrderNo').value = oParam;
    var pollTimer = null;
    var lastJson = '';
    var lastQuery = null;
    function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
    function renderResults(orders, flash) {
      var box = el('trackResults');
      box.innerHTML = orders.map(trackCardHtml).join('') +
        '<p class="sm mut" style="text-align:center;margin-top:12px">● Live — leave this page open. When the shop updates your order, the new status will appear here on its own.</p>';
      if (flash) { var c = box.querySelector('.card'); if (c) c.classList.add('trackflash'); }
    }
    function runQuery(q, isPoll) {
      return api('/api/orders/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(q) })
        .then(function (res) {
          if (!res.ok || !res.data.ok) return false;
          var j = JSON.stringify(res.data.orders || []);
          if (isPoll && j === lastJson) return true;
          lastJson = j;
          if (!res.data.orders.length) return false;
          renderResults(res.data.orders, isPoll);
          return true;
        }).catch(function () { return false; });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      stopPoll();
      var msg = el('trackMsg');
      var box = el('trackResults');
      msg.style.color = '#5C6B62'; msg.textContent = 'Searching…';
      box.innerHTML = '';
      lastJson = '';
      lastQuery = { phone: el('trackPhone').value, orderNo: el('trackOrderNo').value };
      api('/api/orders/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lastQuery) })
        .then(function (res) {
          if (!res.ok || !res.data.ok) {
            msg.style.color = '#B03A3A';
            msg.textContent = (res.data && res.data.message) || 'Not found.';
            return;
          }
          msg.textContent = '';
          if (!res.data.orders.length) {
            box.innerHTML = '<div class="card tracknf"><span class="ticon">📦</span><h3>Order Not Found</h3>' +
              '<p class="mut">We couldn\'t find an order with that number. Please double-check and try again.</p>' +
              '<a class="btn" href="/">Back to Shopping</a></div>';
            return;
          }
          lastJson = JSON.stringify(res.data.orders);
          renderResults(res.data.orders, false);
          // লাইভ পোলিং: কাস্টমার বসে থাকলেই স্ট্যাটাস বদল নিজে থেকে দেখা যাবে
          pollTimer = setInterval(function () {
            if (document.hidden || !lastQuery) return;
            runQuery(lastQuery, true);
          }, 15000);
        })
        .catch(function () { msg.style.color = '#B03A3A'; msg.textContent = 'Could not reach the server.'; });
    });
  }

  /* ── General wiring ── */
  function wireChrome() {
    // Password visibility toggles — every .eye[data-for] button (login, register, account)
    var EYE_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 5.2A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5c1.7 0 3.2-.5 4.5-1.2M9.9 6.1A10.4 10.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.5 17.5 0 0 1-2.9 3.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3.5 3.5l17 17"/></svg>';
    document.querySelectorAll('.eye[data-for]').forEach(function (b) {
      b.addEventListener('click', function () {
        var inp = el(b.getAttribute('data-for'));
        if (!inp) return;
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        b.innerHTML = show ? EYE_OFF : EYE_ON;
        b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        inp.focus();
      });
    });
    var burger = el('burgerBtn');
    // Menu drawer (slide-in category panel, like the reference shop)
    function openMenu() {
      var d = el('menuDrawer'); var s = el('menuScrim');
      if (d) d.hidden = false;
      if (s) s.hidden = false;
      document.body.style.overflow = 'hidden';
    }
    function closeMenu() {
      var d = el('menuDrawer'); var s = el('menuScrim');
      if (d) d.hidden = true;
      if (s) s.hidden = true;
      document.body.style.overflow = '';
    }
    if (burger) burger.addEventListener('click', openMenu);
    var mnMenu = el('mnavMenu');
    if (mnMenu) mnMenu.addEventListener('click', openMenu);
    var menuX = el('menuClose');
    if (menuX) menuX.addEventListener('click', closeMenu);
    var menuS = el('menuScrim');
    if (menuS) menuS.addEventListener('click', closeMenu);
    var mdList = el('mCats');
    if (mdList) mdList.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    // "More" dropdown in the header (hover on desktop, click/tap anywhere)
    var moreB = el('moreBtn');
    var moreM = el('moreMenu');
    var morePinned = false;
    function showMore() { if (moreM) { moreM.hidden = false; if (moreB) moreB.setAttribute('aria-expanded', 'true'); } }
    function hideMore() { if (moreM) { moreM.hidden = true; if (moreB) moreB.setAttribute('aria-expanded', 'false'); } morePinned = false; }
    if (moreB && moreM) {
      moreB.addEventListener('click', function (e) {
        e.stopPropagation();
        if (moreM.hidden) { showMore(); morePinned = true; }
        else if (morePinned) hideMore();
        else morePinned = true; // opened by hover/tap-enter — this click pins it open
      });
      var wrap = moreB.parentElement;
      if (wrap) {
        wrap.addEventListener('mouseenter', function () { showMore(); });
        wrap.addEventListener('mouseleave', function () { if (!morePinned) hideMore(); });
      }
      document.addEventListener('click', function (e) { if (!moreM.hidden && !e.target.closest('.hactwrap')) hideMore(); });
    }
    // Mobile search bar (slides in from the top when the bottom-nav Search is tapped)
    function openSearch() {
      var bar = el('searchBar');
      if (!bar) return;
      bar.hidden = false;
      var inp = el('sbInput');
      if (inp) setTimeout(function () { inp.focus(); }, 60);
    }
    function closeSearch() { var bar = el('searchBar'); if (bar) bar.hidden = true; }
    var mnSearch = el('mnavSearch');
    if (mnSearch) mnSearch.addEventListener('click', openSearch);
    var sbX = el('sbClose');
    if (sbX) sbX.addEventListener('click', closeSearch);
    var sbF = el('sbForm');
    if (sbF) sbF.addEventListener('submit', function (e) { e.preventDefault(); closeSearch(); doSearch(el('sbInput').value.trim()); });
    var cb = el('cartBtn');
    if (cb) cb.addEventListener('click', function () { openDrawer(); });
    var fcb = el('floatCart');
    if (fcb) fcb.addEventListener('click', function () { openDrawer(); });
    // When the footer is on screen the floating cart moves away — it does not cover footer payment logos/text
    var footEl = document.querySelector('footer.site');
    if (fcb && footEl && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        fcb.classList.toggle('away', !!es[0].isIntersecting);
      }, { threshold: 0.04 }).observe(footEl);
    }
    var dc = el('drawerClose');
    if (dc) dc.addEventListener('click', closeDrawer);
    var sc = el('scrim');
    if (sc) sc.addEventListener('click', closeDrawer);
    function doSearch(v) {
      if (el('prodGrid')) {
        state.query = v;
        state.jfy = 10;
        renderProdGrid();
        document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
      } else {
        location.href = '/?q=' + encodeURIComponent(v) + '#products';
      }
    }
    var sf = el('searchForm');
    if (sf) sf.addEventListener('submit', function (e) { e.preventDefault(); doSearch(el('searchInput').value.trim()); });
    var msf = el('mSearchForm');
    if (msf) msf.addEventListener('submit', function (e) { e.preventDefault(); doSearch(el('mSearchInput').value.trim()); });
    var sort = el('sortSel');
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; renderProdGrid(); });
    var params = new URLSearchParams(location.search);
    var q = params.get('q');
    if (q && el('prodGrid')) { state.query = q; var si = el('searchInput'); if (si) si.value = q; }
    var f = params.get('f');
    if (f && el('prodGrid')) state.filter = f;
    // Escape closes the drawer, the menus and the modals
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      closeDrawer();
      hideMore();
      closeMenu();
      closeSearch();
      var pp = el('promoPopup'); if (pp) pp.hidden = true;
    });
    // Floating cart stays out of the way on the product, cart and checkout pages
    var path = location.pathname;
    if (fcb && (path.indexOf('/product') === 0 || path.indexOf('/checkout') === 0 || path.indexOf('/cart') === 0)) fcb.style.display = 'none';
    // Chat button also moves away when the footer is on screen (never covers payment logos)
    var cf2 = el('chatFloat');
    if (cf2 && footEl && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        cf2.classList.toggle('away', !!es[0].isIntersecting);
      }, { threshold: 0.04 }).observe(footEl);
    }
    // Live search suggestions — photo, name and price while typing
    function attachSuggest(input, form) {
      if (!input || !form) return;
      var box = document.createElement('div');
      box.className = 'suggest';
      box.hidden = true;
      form.appendChild(box);
      function hide() { box.hidden = true; }
      input.addEventListener('input', function () {
        var v = input.value.trim().toLowerCase();
        if (v.length < 2) { hide(); return; }
        var hits = PRODUCTS.filter(function (p) { return p.name.toLowerCase().indexOf(v) >= 0; }).slice(0, 6);
        if (!hits.length) { hide(); return; }
        box.innerHTML = hits.map(function (p) {
          var img = (p.images || [])[0] || '';
          return '<a class="sugrow" href="/product?id=' + encodeURIComponent(p.id) + '">' +
            (img ? '<img src="' + esc(img) + '" alt="">' : '') +
            '<span class="sugname">' + esc(p.name) + '</span><b>' + taka(p.price) + '</b></a>';
        }).join('');
        box.hidden = false;
      });
      input.addEventListener('blur', function () { setTimeout(hide, 180); });
      input.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
      form.addEventListener('submit', hide);
    }
    attachSuggest(el('searchInput'), el('searchForm'));
    attachSuggest(el('mSearchInput'), el('mSearchForm'));
    attachSuggest(el('sbInput'), el('sbForm'));
  }

  /* ── Promo popup (Admin → Settings) — once per session, homepage only ── */
  var popupDone = false;
  function maybeShowPopup() {
    if (popupDone) return;
    if (location.pathname !== '/') return;
    if (!CFG.popupEnabled || (!CFG.popupImage && !CFG.popupTitle)) return;
    popupDone = true;
    try { if (sessionStorage.getItem('cs_popup_seen')) return; } catch (e) {}
    var pop = el('promoPopup');
    if (!pop) return;
    var img = el('popImg');
    if (CFG.popupImage && img) { img.src = CFG.popupImage; img.hidden = false; }
    el('popTitle').textContent = CFG.popupTitle || '';
    el('popSub').textContent = CFG.popupSub || '';
    el('popLink').href = CFG.popupLink || '/category?c=offer';
    function seen() { try { sessionStorage.setItem('cs_popup_seen', '1'); } catch (e) {} }
    el('popClose').addEventListener('click', function () { pop.hidden = true; seen(); });
    pop.addEventListener('click', function (e) { if (e.target === pop) { pop.hidden = true; seen(); } });
    el('popLink').addEventListener('click', seen);
    setTimeout(function () { pop.hidden = false; }, 900);
  }

  /* ── Customer accounts ── */
  var CUST = null;
  function initCustomer() {
    api('/api/customer/me').then(function (res) {
      if (!res.ok || !res.data.ok || !res.data.customer) { initAccountPage(null, []); return; }
      CUST = res.data.customer;
      var first = String(CUST.name || '').split(' ')[0];
      var sb = el('signBtn');
      if (sb) sb.setAttribute('href', '/account');
      var lab = el('signLab');
      if (lab && first) lab.textContent = first;
      var hello = el('mdHello');
      if (hello) hello.textContent = 'Hello, ' + (first || 'there') + '!';
      var ms = el('mdSignin');
      if (ms) { ms.textContent = 'My Account'; ms.setAttribute('href', '/account'); }
      var cn = el('coName'); if (cn && !cn.value) cn.value = CUST.name || '';
      var cp = el('coPhone'); if (cp && !cp.value) cp.value = CUST.phone || '';
      var ce = el('coEmail'); if (ce && !ce.value && CUST.email) ce.value = CUST.email;
      var tp = el('trackPhone'); if (tp && !tp.value) tp.value = CUST.phone || '';
      initAccountPage(CUST, res.data.orders || []);
    }).catch(function () { initAccountPage(null, []); });
  }
  function orderCardHtml(o) {
    var cls = o.status === 'Delivered' ? 'ok' : (o.status === 'Cancelled' ? 'bad' : (o.status === 'Returned' ? 'ret' : (o.status === 'Confirmed' ? 'info' : 'wait')));
    return '<div class="card" style="padding:16px 18px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">' +
      '<b class="mono">' + esc(o.orderNo) + '</b><span class="sm mut">' + esc(String(o.createdAt || '').slice(0, 10)) + '</span>' +
      '<span class="st ' + cls + '">' + esc(o.status) + '</span></div>' +
      '<p class="sm mut" style="margin-top:6px">' + o.items.map(function (i) { return esc(i.name) + ' × ' + bn(i.qty); }).join(', ') + '</p>' +
      '<p style="margin-top:4px">Total: <b>' + taka(o.total) + '</b> · <a class="gtxt b" href="/track?o=' + encodeURIComponent(o.orderNo) + '">Track</a></p></div>';
  }
  function initAccountPage(cust, orders) {
    var main = el('accMain');
    if (!main) return;
    if (!cust) { location.replace('/login'); return; }
    var loading = el('accLoading');
    if (loading) loading.hidden = true;
    main.hidden = false;
    var ACC = { addresses: null, reviewable: null, coupons: null, avatar: cust.avatar || '', editAddrId: 0 };
    function setAvatar(box) {
      if (!box) return;
      if (ACC.avatar) { box.innerHTML = '<img src="' + ACC.avatar + '" alt="">'; box.style.background = 'none'; }
      else { box.innerHTML = ''; box.textContent = String(cust.name || '?').trim().charAt(0).toUpperCase(); box.style.background = ''; }
    }
    function paintHead() {
      el('accName').textContent = cust.name;
      el('accMeta').textContent = cust.phone + (cust.email ? ' • ' + cust.email : '');
      setAvatar(el('accAvatar'));
    }
    paintHead();
    // Orders (full list + dashboard)
    el('accOrders').innerHTML = orders.map(orderCardHtml).join('');
    var emp = el('accEmpty');
    if (emp) emp.hidden = orders.length > 0;
    function paintDash() {
      var running = orders.filter(function (o) { return o.status === 'New' || o.status === 'Confirmed'; }).length;
      var spent = orders.filter(function (o) { return o.status !== 'Cancelled' && o.status !== 'Returned'; }).reduce(function (s, o) { return s + (o.total || 0); }, 0);
      var cartItems = getCart().reduce(function (s, i) { return s + (i.qty || 0); }, 0);
      var addrN = ACC.addresses ? ACC.addresses.length : '–';
      el('dashStats').innerHTML =
        '<div class="statchip"><b>' + bn(orders.length) + '</b><span>Total Orders Placed</span></div>' +
        '<div class="statchip"><b>' + bn(running) + '</b><span>Running Orders</span></div>' +
        '<div class="statchip"><b>' + bn(cartItems) + '</b><span>Items in Cart</span></div>' +
        '<div class="statchip"><b>' + taka(spent) + '</b><span>Amount Spent</span></div>' +
        '<div class="statchip"><b>' + bn(addrN) + '</b><span>Saved Addresses</span></div>' +
        '<div class="statchip"><b>' + bn(ACC.coupons ? ACC.coupons.length : 0) + '</b><span>My Coupons</span></div>';
      el('dashRecent').innerHTML = orders.length
        ? orders.slice(0, 3).map(orderCardHtml).join('')
        : '<div class="card" style="text-align:center;padding:28px 20px"><p class="mut" style="margin-bottom:14px">No orders yet — your orders will appear here.</p><a class="btn" href="/">Start Shopping</a></div>';
    }
    paintDash();
    // লাইভ অর্ডার আপডেট: অ্যাডমিন স্ট্যাটাস বদলালেই এখানে নিজে থেকে বদলে যাবে — রিফ্রেশ লাগবে না
    var ordersJson = JSON.stringify(orders);
    setInterval(function () {
      if (document.hidden) return;
      api('/api/customer/me').then(function (res) {
        if (!res.ok || !res.data.ok) return;
        var fresh = res.data.orders || [];
        var j = JSON.stringify(fresh);
        if (j === ordersJson) return;
        ordersJson = j;
        orders = fresh;
        el('accOrders').innerHTML = orders.map(orderCardHtml).join('');
        var emp2 = el('accEmpty');
        if (emp2) emp2.hidden = orders.length > 0;
        paintDash();
      }).catch(function () {});
    }, 20000);
    // Tab switching (hash-routed)
    var loaded = {};
    function go(tab) {
      document.querySelectorAll('#accNav [data-atab]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-atab') === tab); });
      document.querySelectorAll('.accpanel').forEach(function (p) { p.hidden = p.id !== 'atab-' + tab; });
      var nv0 = el('accNav'); if (nv0) nv0.classList.remove('open');
      var mb0 = el('accMenuBtn'); if (mb0) mb0.setAttribute('aria-expanded', 'false');
      try { history.replaceState(null, '', '#' + tab); } catch (e) {}
      if (tab === 'coupons' && !loaded.coupons) { loaded.coupons = true; loadCoupons(); }
      if (tab === 'address' && !loaded.address) { loaded.address = true; loadAddresses(); }
      if (tab === 'reviews' && !loaded.reviews) { loaded.reviews = true; loadReviews(); }
    }
    document.querySelectorAll('#accNav [data-atab]').forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-atab')); });
    });
    // Mobile: hamburger button in the account header opens/closes the section list
    var accMb = el('accMenuBtn');
    if (accMb) accMb.addEventListener('click', function () {
      var nv = el('accNav');
      if (!nv) return;
      var open = nv.classList.toggle('open');
      accMb.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    // Coupons
    function loadCoupons() {
      api('/api/customer/coupons').then(function (res) {
        var list = (res.ok && res.data.ok && res.data.coupons) || [];
        ACC.coupons = list;
        el('couponList').innerHTML = list.length ? list.map(function (c) {
          return '<div class="couponcard"><span class="cpct">' + bn(c.percent) + '% OFF</span>' +
            '<div style="flex:1;min-width:0"><span class="ccode">' + esc(c.code) + '</span>' +
            '<p class="mut sm">Use this code at checkout to get ' + bn(c.percent) + '% off your order.</p></div>' +
            '<button class="btn ghost sm" type="button" data-copy="' + esc(c.code) + '">Copy</button></div>';
        }).join('') : '<div class="card" style="padding:22px;text-align:center"><p class="mut">No coupons are available right now. New offers will appear here.</p></div>';
        el('couponList').querySelectorAll('[data-copy]').forEach(function (b) {
          b.addEventListener('click', function () {
            var done = function () { b.textContent = 'Copied ✓'; setTimeout(function () { b.textContent = 'Copy'; }, 1600); };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(b.getAttribute('data-copy')).then(done).catch(done);
            else done();
          });
        });
      }).catch(function () { el('couponList').innerHTML = '<p class="mut">Could not load coupons.</p>'; });
    }
    // Addresses
    function fillThanas(sel, district, keep) {
      var subs = (window.BD_AREAS && window.BD_AREAS[district]) || [];
      sel.innerHTML = '<option value="">Select Thana</option>' + subs.map(function (t) { return '<option' + (t === keep ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
      sel.disabled = !subs.length;
    }
    var dsel = el('adDistrict');
    if (dsel && window.BD_AREAS) {
      Object.keys(window.BD_AREAS).forEach(function (d) {
        var o = document.createElement('option'); o.value = d; o.textContent = d; dsel.appendChild(o);
      });
      dsel.addEventListener('change', function () { fillThanas(el('adThana'), dsel.value, ''); });
    }
    function addrCard(a) {
      return '<div class="card addrcard" style="padding:16px 18px">' +
        '<span class="alabel">' + esc(a.label || 'Home') + '</span>' + (a.isDefault ? ' <span class="alabel adef">Default</span>' : '') +
        '<p style="margin-top:9px"><b>' + esc(a.name) + '</b> · ' + esc(a.phone) + '</p>' +
        '<p class="mut" style="margin-top:2px">' + esc(a.address) + ', ' + esc(a.thana) + ', ' + esc(a.district) + '</p>' +
        '<div class="addrrow">' +
        '<button class="linkbtn" type="button" data-aedit="' + a.id + '">Edit</button>' +
        (a.isDefault ? '' : '<button class="linkbtn" type="button" data-adef="' + a.id + '">Set as Default</button>') +
        '<button class="linkbtn red" type="button" data-adel="' + a.id + '">Delete</button></div></div>';
    }
    function paintAddresses() {
      el('addrList').innerHTML = ACC.addresses.length ? ACC.addresses.map(addrCard).join('')
        : '<div class="card" style="padding:22px;text-align:center"><p class="mut">No saved addresses yet. Add one and it will be filled in for you at checkout.</p></div>';
      el('addrList').querySelectorAll('[data-aedit]').forEach(function (b) { b.addEventListener('click', function () { openAddrForm(Number(b.getAttribute('data-aedit'))); }); });
      el('addrList').querySelectorAll('[data-adel]').forEach(function (b) { b.addEventListener('click', function () { postAddr({ op: 'delete', id: Number(b.getAttribute('data-adel')) }); }); });
      el('addrList').querySelectorAll('[data-adef]').forEach(function (b) { b.addEventListener('click', function () { postAddr({ op: 'default', id: Number(b.getAttribute('data-adef')) }); }); });
      paintDash();
    }
    function postAddr(payload) {
      api('/api/customer/addresses', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (res) {
          if (res.ok && res.data.ok) { ACC.addresses = res.data.addresses || []; paintAddresses(); el('addrForm').hidden = true; }
          else { var m = el('adMsg'); m.style.color = '#B03A3A'; m.textContent = (res.data && res.data.message) || 'Could not save the address.'; }
        }).catch(function () {});
    }
    function openAddrForm(id) {
      ACC.editAddrId = id || 0;
      var f = el('addrForm');
      f.hidden = false;
      el('addrFormTitle').textContent = id ? 'Edit Address' : 'New Address';
      var a = id ? (ACC.addresses || []).filter(function (x) { return x.id === id; })[0] : null;
      el('adLabel').value = a ? a.label : 'Home';
      el('adName').value = a ? a.name : cust.name;
      el('adPhone').value = a ? a.phone : cust.phone;
      el('adAddress').value = a ? a.address : '';
      el('adDefault').checked = a ? !!a.isDefault : false;
      el('adMsg').textContent = '';
      dsel.value = a ? a.district : '';
      fillThanas(el('adThana'), dsel.value, a ? a.thana : '');
      f.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    function loadAddresses() {
      api('/api/customer/addresses').then(function (res) {
        ACC.addresses = (res.ok && res.data.ok && res.data.addresses) || [];
        paintAddresses();
      }).catch(function () { ACC.addresses = []; paintAddresses(); });
    }
    el('addrNewBtn').addEventListener('click', function () { openAddrForm(0); });
    el('adCancel').addEventListener('click', function () { el('addrForm').hidden = true; });
    el('addrForm').addEventListener('submit', function (e) {
      e.preventDefault();
      postAddr({
        op: 'upsert', id: ACC.editAddrId,
        label: el('adLabel').value, name: el('adName').value, phone: el('adPhone').value,
        address: el('adAddress').value, district: el('adDistrict').value, thana: el('adThana').value,
        isDefault: el('adDefault').checked,
      });
    });
    // Reviews
    function starRow(rating) {
      var s = '';
      for (var i = 0; i < 5; i++) s += i < rating ? '★' : '☆';
      return s;
    }
    function paintReviews() {
      var box = el('reviewList');
      if (!ACC.reviewable || !ACC.reviewable.length) {
        box.innerHTML = '<div class="card" style="padding:22px;text-align:center"><p class="mut">Nothing to review yet — once an order is delivered, its products will appear here.</p></div>';
        return;
      }
      box.innerHTML = ACC.reviewable.map(function (r) {
        var prod = PRODUCTS.filter(function (p) { return p.id === r.productId; })[0];
        var img = prod && prod.images && prod.images[0] ? prod.images[0] : '';
        var head = '<div style="display:flex;gap:12px;align-items:center">' +
          (img ? '<img src="' + esc(img) + '" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:10px">' : '') +
          '<b style="flex:1;min-width:0">' + esc(r.name) + '</b>' +
          '<a class="linkbtn" href="/product?id=' + encodeURIComponent(r.productId) + '">View</a></div>';
        if (r.review) {
          return '<div class="card" style="padding:16px 18px">' + head +
            '<div class="pstars" style="margin-top:10px">' + starRow(r.review.rating) + '</div>' +
            (r.review.text ? '<p style="margin-top:4px">' + esc(r.review.text) + '</p>' : '') +
            '<p class="mut sm" style="margin-top:4px">Your review' + (r.review.active ? ' is live on the product page.' : ' is hidden by the shop.') + '</p></div>';
        }
        return '<div class="card" style="padding:16px 18px">' + head +
          '<div class="starpick" data-pick="' + esc(r.productId) + '" style="margin-top:10px">' +
          [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-star="' + n + '" class="' + (n <= 5 ? 'on' : '') + '">★</button>'; }).join('') + '</div>' +
          '<textarea class="inp" data-rtext="' + esc(r.productId) + '" rows="2" placeholder="Write your review (optional)" style="margin-top:8px"></textarea>' +
          '<p class="msg" data-rmsg="' + esc(r.productId) + '"></p>' +
          '<button class="btn sm" type="button" data-rsubmit="' + esc(r.productId) + '">Submit Review</button></div>';
      }).join('');
      box.querySelectorAll('.starpick').forEach(function (pick) {
        var pid = pick.getAttribute('data-pick');
        pick._rating = 5;
        pick.querySelectorAll('[data-star]').forEach(function (b) {
          b.addEventListener('click', function () {
            pick._rating = Number(b.getAttribute('data-star'));
            pick.querySelectorAll('[data-star]').forEach(function (x) { x.classList.toggle('on', Number(x.getAttribute('data-star')) <= pick._rating); });
          });
        });
        var sub = box.querySelector('[data-rsubmit="' + pid + '"]');
        if (sub) sub.addEventListener('click', function () {
          var txt = box.querySelector('[data-rtext="' + pid + '"]').value;
          api('/api/customer/reviews', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ productId: pid, rating: pick._rating || 5, text: txt }) })
            .then(function (res) {
              var m = box.querySelector('[data-rmsg="' + pid + '"]');
              if (res.ok && res.data.ok) { loaded.reviews = false; loadReviews(); }
              else { m.style.color = '#B03A3A'; m.textContent = (res.data && res.data.message) || 'Could not save the review.'; }
            }).catch(function () {});
        });
      });
    }
    function loadReviews() {
      api('/api/customer/reviews').then(function (res) {
        ACC.reviewable = (res.ok && res.data.ok && res.data.reviewable) || [];
        paintReviews();
      }).catch(function () { ACC.reviewable = []; paintReviews(); });
    }
    // Profile
    el('pfName').value = cust.name;
    el('pfPhone').value = cust.phone;
    el('pfEmail').value = cust.email || '';
    setAvatar(el('pfAvatar'));
    el('pfPhoto').addEventListener('change', function () {
      var file = el('pfPhoto').files && el('pfPhoto').files[0];
      if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        var img = new Image();
        img.onload = function () {
          var c = document.createElement('canvas');
          var s = Math.min(1, 256 / Math.max(img.width, img.height));
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ACC.avatar = c.toDataURL('image/jpeg', 0.85);
          setAvatar(el('pfAvatar'));
        };
        img.src = String(rd.result || '');
      };
      rd.readAsDataURL(file);
    });
    el('pfForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var m = el('pfMsg');
      var btn = el('pfSave');
      btn.disabled = true;
      api('/api/customer/profile', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: el('pfName').value, phone: el('pfPhone').value, email: el('pfEmail').value, avatar: ACC.avatar }) })
        .then(function (res) {
          btn.disabled = false;
          if (res.ok && res.data.ok) {
            cust = res.data.customer; CUST = cust;
            ACC.avatar = cust.avatar || '';
            paintHead(); setAvatar(el('pfAvatar'));
            m.style.color = '#2E7D32'; m.textContent = 'Profile saved.';
          } else { m.style.color = '#B03A3A'; m.textContent = (res.data && res.data.message) || 'Could not save your profile.'; }
        }).catch(function () { btn.disabled = false; m.style.color = '#B03A3A'; m.textContent = 'Could not reach the server.'; });
    });
    // Change password
    el('pwForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var m = el('pwMsg');
      if (el('pwNew').value !== el('pwNew2').value) { m.style.color = '#B03A3A'; m.textContent = 'The new passwords do not match.'; return; }
      api('/api/customer/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ current: el('pwCur').value, next: el('pwNew').value }) })
        .then(function (res) {
          if (res.ok && res.data.ok) {
            m.style.color = '#2E7D32'; m.textContent = 'Password updated.';
            el('pwCur').value = ''; el('pwNew').value = ''; el('pwNew2').value = '';
          } else { m.style.color = '#B03A3A'; m.textContent = (res.data && res.data.message) || 'Could not update the password.'; }
        }).catch(function () { m.style.color = '#B03A3A'; m.textContent = 'Could not reach the server.'; });
    });
    // Delete account (two-step confirm)
    var delArmed = false;
    el('delBtn').addEventListener('click', function () {
      var m = el('delMsg');
      var btn = el('delBtn');
      if (!el('delPass').value) { m.style.color = '#B03A3A'; m.textContent = 'Please enter your password first.'; return; }
      if (!delArmed) {
        delArmed = true;
        btn.textContent = 'Yes, Permanently Delete My Account';
        btn.classList.add('armed');
        m.style.color = '#B03A3A'; m.textContent = 'Are you sure? Tap the button again to delete your account for good.';
        return;
      }
      btn.disabled = true;
      api('/api/customer/delete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: el('delPass').value }) })
        .then(function (res) {
          if (res.ok && res.data.ok) { location.href = '/'; }
          else {
            btn.disabled = false; delArmed = false;
            btn.textContent = 'Delete My Account'; btn.classList.remove('armed');
            m.style.color = '#B03A3A'; m.textContent = (res.data && res.data.message) || 'Could not delete the account.';
          }
        }).catch(function () { btn.disabled = false; m.style.color = '#B03A3A'; m.textContent = 'Could not reach the server.'; });
    });
    // Initial tab from hash
    var h = (location.hash || '').replace('#', '');
    go(['dash', 'orders', 'coupons', 'address', 'reviews', 'support', 'profile', 'password', 'delete'].indexOf(h) >= 0 ? h : 'dash');
  }
  function initAuthPages() {
    var lf = el('loginForm');
    if (lf) {
      var saved = '';
      try { saved = localStorage.getItem('cs_remember') || ''; } catch (e) {}
      if (saved) { el('liIdent').value = saved; el('liRemember').checked = true; }
      lf.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = el('liMsg'); var btn = el('liBtn');
        var ident = el('liIdent').value.trim(); var pass = el('liPass').value;
        msg.style.color = '#B03A3A';
        if (!ident || !pass) { msg.textContent = 'Please enter your mobile number or email and your password.'; return; }
        btn.disabled = true; msg.style.color = '#5C6B62'; msg.textContent = 'Signing in…';
        api('/api/customer/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: ident, password: pass }) })
          .then(function (res) {
            btn.disabled = false;
            if (!res.ok || !res.data.ok) { msg.style.color = '#B03A3A'; msg.textContent = (res.data && res.data.message) || 'Sign in failed.'; return; }
            try {
              if (el('liRemember').checked) localStorage.setItem('cs_remember', ident);
              else localStorage.removeItem('cs_remember');
            } catch (e2) {}
            location.href = '/account';
          })
          .catch(function () { btn.disabled = false; msg.style.color = '#B03A3A'; msg.textContent = 'Could not reach the server.'; });
      });
    }
    var rf = el('regForm');
    if (rf) {
      rf.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = el('rgMsg'); var btn = el('rgBtn');
        msg.style.color = '#B03A3A';
        var name = el('rgName').value.trim(), phone = el('rgPhone').value.trim(), email = el('rgEmail').value.trim();
        var p1 = el('rgPass').value, p2 = el('rgPass2').value;
        if (name.length < 3) { msg.textContent = 'Please enter your full name.'; return; }
        if (!/^01\d{9}$/.test(phone.replace(/[\s-]/g, ''))) { msg.textContent = 'Please enter a valid mobile number (01XXXXXXXXX).'; return; }
        if (p1.length < 6) { msg.textContent = 'Password must be at least 6 characters.'; return; }
        if (p1 !== p2) { msg.textContent = 'The two passwords do not match.'; return; }
        btn.disabled = true; msg.style.color = '#5C6B62'; msg.textContent = 'Creating your account…';
        api('/api/customer/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: name, phone: phone, email: email, password: p1 }) })
          .then(function (res) {
            btn.disabled = false;
            if (!res.ok || !res.data.ok) { msg.style.color = '#B03A3A'; msg.textContent = (res.data && res.data.message) || 'Could not create the account.'; return; }
            location.href = '/account';
          })
          .catch(function () { btn.disabled = false; msg.style.color = '#B03A3A'; msg.textContent = 'Could not reach the server.'; });
      });
    }
    var lo = el('logoutBtn');
    if (lo) lo.addEventListener('click', function () {
      api('/api/customer/logout', { method: 'POST' }).then(function () { location.href = '/'; }).catch(function () { location.href = '/'; });
    });
  }
  function renderFaqs() {
    var box = el('faqList');
    if (!box) return;
    var list = (FAQS || []).filter(function (f) { return f && f.q; });
    box.innerHTML = list.length ? list.map(function (f) {
      return '<details class="faqitem"><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>';
    }).join('') : '<p class="mut">No questions yet.</p>';
  }

  /* ── Start ── */
  function start() {
    // The very first render uses the last-known (backend-set) theme — the demo default colour never paints.
    // Whether the gate lifts normally or by the failsafe, the cached colour shows — never the default.
    try { var ct = JSON.parse(localStorage.getItem('cs-theme') || 'null'); if (ct && ct.brand) CFG.theme = ct; } catch (e) {}
    wireChrome();
    renderCartBadge();
    renderDrawer();
    applyConfig();
    renderHome();
    initProductPage();
    renderCartPage();
    initCheckout();
    initTrack();
    initAuthPages();
    initCustomer();
    renderFaqs();
    // Load real data — the config fetch already runs from the head (window.__cfgP); use it
    var cfgP = window.__cfgP
      ? window.__cfgP.then(function (d) { return d && d.ok ? { ok: true, data: d } : null; }).catch(function () { return null; })
      : api('/api/site-config').catch(function () { return null; });
    // As soon as config arrives, apply the theme and lift the gate — no waiting for products (the real flash fix)
    cfgP.then(function (cfgRes0) {
      if (cfgRes0 && cfgRes0.ok && cfgRes0.data.ok) {
        CFG = cfgRes0.data.config;
        CATS = cfgRes0.data.categories || CATS;
        REVIEWS = cfgRes0.data.reviews || REVIEWS;
        FAQS = cfgRes0.data.faqs || FAQS;
      }
      applyConfig();
      renderFaqs();
      document.documentElement.classList.remove('tgate');
    });
    Promise.all([
      cfgP,
      api('/api/products').catch(function () { return null; }),
    ]).then(function (rs) {
      var cfgRes = rs[0], prodRes = rs[1];
      if (cfgRes && cfgRes.ok && cfgRes.data.ok) {
        CFG = cfgRes.data.config;
        CATS = cfgRes.data.categories || CATS;
        REVIEWS = cfgRes.data.reviews || REVIEWS;
        FAQS = cfgRes.data.faqs || FAQS;
      }
      if (prodRes && prodRes.ok && prodRes.data.ok && prodRes.data.products.length) {
        PRODUCTS = prodRes.data.products;
      }
      applyConfig();
      renderHome();
      initProductPage();
      renderCartPage();
      renderDrawer();
      renderFaqs();
      if (el('coItems')) renderCheckoutSummary();
      // Real theme applied — lift the theme gate and show the page (flash prevention)
      document.documentElement.classList.remove('tgate');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
