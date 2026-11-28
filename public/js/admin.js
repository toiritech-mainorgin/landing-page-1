/* Classic Shop — অ্যাডমিন প্যানেল ইঞ্জিন */
(function () {
  'use strict';
  var T = window.t || function (k) { return k; };
  function isEn() { return window.__adminLang === 'en'; }
  var D = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  function bn(s) {
    if (isEn()) return String(s);
    return String(s).replace(/\d/g, function (d) { return D[+d]; });
  }
  function taka(n) { return '৳' + bn(Number(n || 0).toLocaleString('en-IN')); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(id) { return document.getElementById(id); }
  // অর্ডার আইটেমের ভেরিয়েন্ট লেখা: vars থাকলে "নাম: মান / নাম: মান", না থাকলে পুরনো size/color
  function ordVarText(i) {
    if (i.vars && typeof i.vars === 'object' && Object.keys(i.vars).length) {
      return Object.keys(i.vars).map(function (k) { return k + ': ' + i.vars[k]; }).join(' / ');
    }
    return [i.size, i.color].filter(Boolean).join('/');
  }
  function api(path, opts) {
    return fetch(path, Object.assign({ credentials: 'same-origin', cache: 'no-store' }, opts || {}))
      .then(function (r) {
        return r.json().then(function (data) { return { status: r.status, ok: r.ok, data: data }; });
      });
  }
  function apiJson(path, method, payload) {
    return api(path, { method: method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload || {}) });
  }
  /* ── ছবি আপলোড: যেকোনো সাইজের ছবি → হাই-কোয়ালিটি কম্প্রেস (1600px, q0.88) → chunked মিডিয়া স্টোর ── */
  function sendMedia(b64, mime) {
    var CH = 60000, chunks = [];
    for (var i = 0; i < b64.length; i += CH) chunks.push(b64.slice(i, i + CH));
    return apiJson('/api/admin/media', 'POST', { op: 'start' }).then(function (r) {
      var id = r.data && r.data.id;
      if (!id) throw new Error('start failed');
      var chain = Promise.resolve();
      chunks.forEach(function (c) {
        chain = chain.then(function () {
          return apiJson('/api/admin/media', 'POST', { op: 'chunk', id: id, data: c }).then(function (rc) {
            if (!rc.data || !rc.data.ok) throw new Error('chunk failed');
          });
        });
      });
      return chain.then(function () { return apiJson('/api/admin/media', 'POST', { op: 'finish', id: id, mime: mime }); })
        .then(function (r2) {
          if (!r2.data || !r2.data.ok) throw new Error('finish failed');
          return '/api/media/' + id;
        });
    });
  }
  function uploadImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (/svg/.test(file.type)) {
        var r0 = new FileReader();
        r0.onload = function () { sendMedia(String(r0.result).split(',')[1] || '', 'image/svg+xml').then(resolve, reject); };
        r0.onerror = reject;
        r0.readAsDataURL(file);
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          try {
            var max = 1600;
            var scale = Math.min(1, max / Math.max(img.width, img.height));
            var cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(img.width * scale));
            cv.height = Math.max(1, Math.round(img.height * scale));
            var ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.drawImage(img, 0, 0, cv.width, cv.height);
            sendMedia(cv.toDataURL('image/jpeg', 0.88).split(',')[1] || '', 'image/jpeg').then(resolve, reject);
          } catch (e) { reject(e); }
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  function deleteMedia(url) {
    var m = /^\/api\/media\/([A-Za-z0-9]+)$/.exec(String(url || ''));
    if (m) apiJson('/api/admin/media', 'POST', { op: 'delete', id: m[1] }).catch(function () {});
  }
  var IMG_BINDS = [];
  function refreshImgPreviews() {
    IMG_BINDS.forEach(function (b) {
      var inp = el(b.target), p = el(b.prev);
      if (!inp || !p) return;
      p.src = inp.value || '';
      p.style.visibility = inp.value ? 'visible' : 'hidden';
    });
  }
  function bindImageUpload(fileId, targetId, prevId, stateId) {
    var f = el(fileId);
    if (!f) return;
    IMG_BINDS.push({ target: targetId, prev: prevId });
    refreshImgPreviews();
    f.addEventListener('change', function () {
      var file = f.files[0];
      if (!file) return;
      var st = el(stateId);
      if (st) st.textContent = 'Uploading…';
      uploadImageFile(file).then(function (url) {
        el(targetId).value = url;
        refreshImgPreviews();
        if (st) st.textContent = 'Uploaded ✓ — now press Save below.';
      }).catch(function () { if (st) st.textContent = 'Upload failed — please try again.'; });
      f.value = '';
    });
  }
  function setMsg(elm, text, ok) {
    if (!elm) return;
    elm.style.color = ok ? '#0A5C3B' : '#B03A3A';
    elm.textContent = text;
  }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(String(iso).replace(' ', 'T') + (String(iso).indexOf('T') === -1 ? 'Z' : ''));
    if (isNaN(d.getTime())) return '—';
    return bn(d.getDate()) + ' ' + (isEn() ? MONTHS_EN : MONTHS)[d.getMonth()] + ' ' + bn(d.getFullYear());
  }
  function debounce(fn, ms) {
    var t;
    return function () { clearTimeout(t); var a = arguments, s = this; t = setTimeout(function () { fn.apply(s, a); }, ms); };
  }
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
  function applyTheme(t) {
    if (!t || !t.brand) return;
    var r = document.documentElement.style;
    r.setProperty('--brand', t.brand);
    r.setProperty('--brand-d', t.dark || t.brand);
    r.setProperty('--accent', t.accent || '#F59E0B');
    r.setProperty('--soft', t.soft || '#F2F5F3');
    r.setProperty('--radius', (t.radius || 14) + 'px');
    applyFontKey(t.font || 'modern');
    try { localStorage.setItem('cs-theme', JSON.stringify(t)); } catch (e) {}
  }
  function statusChip(status) {
    var cls = status === 'Delivered' ? 'ok' : (status === 'New' ? 'wait' : (status === 'Cancelled' ? 'bad' : (status === 'Returned' ? 'ret' : 'info')));
    return '<span class="st ' + cls + '">' + esc(T('status_' + status)) + '</span>';
  }

  /* ── অথ গার্ড ── */
  fetch('/api/setup').then(function (r) { return r.json(); }).then(function (d) {
    if (d && d.ok && !d.setupDone) { location.href = '/setup'; return null; }
    return api('/api/admin/me');
  }).then(function (res) {
    if (!res) return;
    if (!res.ok || !res.data.ok) { location.href = '/admin/login'; return; }
    el('admGate').hidden = true;
    el('admApp').hidden = false;
    var lo = el('admLogout');
    if (lo) lo.addEventListener('click', function (e) {
      e.preventDefault();
      api('/api/admin/logout', { method: 'POST' }).then(function () { location.href = '/admin/login'; });
    });
    var sideEl = el('admSide');
    if (sideEl) {
      try { var sst = sessionStorage.getItem('adm_side_scroll'); if (sst) sideEl.scrollTop = parseInt(sst, 10) || 0; } catch (e) {}
      var sTick = false;
      sideEl.addEventListener('scroll', function () {
        if (!sTick) { sTick = true; requestAnimationFrame(function () { try { sessionStorage.setItem('adm_side_scroll', String(sideEl.scrollTop)); } catch (e) {} sTick = false; }); }
      }, { passive: true });
    }
    var bg = el('admBurger');
    if (bg) {
      bg.style.display = '';
      bg.addEventListener('click', function () { el('admSide').classList.toggle('open'); });
    }
    // প্যানেলের থিম + দোকানের নাম
    api('/api/admin/settings').then(function (r2) {
      if (r2.ok && r2.data.ok) {
        var s = r2.data.settings || {};
        try { applyTheme(JSON.parse(s.theme || 'null')); } catch (e) {}
        var nm = el('admShopName');
        if (nm && s.shop_name) nm.textContent = s.shop_name;
      }
    });
    initPage();
  }).catch(function () {
    el('admGate').innerHTML = '<p class="mut">' + esc(T('panel_load_failed')) + '<a class="gtxt b" href="">' + esc(T('retry')) + '</a></p>';
  });

  function initPage() {
    if (el('stOrders')) initDashboard();
    if (el('ordBody')) initOrders();
    if (document.querySelector('[data-dio]')) initDataIO();
    if (el('custBody')) initCustomers();
    if (el('gwSave')) initBkashGateway();
    if (el('ngSave')) initNagadGateway();
    if (el('cpAdd')) initCoupons();
    if (el('invBody')) initInventory();
    if (el('pfList')) initProducts();
    if (el('seoList')) initSeo();
    if (el('pkgList')) initPackages();
    if (el('cnSave')) initContent();
    if (el('offList')) initOffers();
    if (el('supWa')) initSupport();
    if (el('pgSlug')) initPages();
    if (el('paySave')) initPayments();
    if (el('mkSave')) initMarketing();
    if (el('delSave')) initDelivery();
    if (el('secSave')) initSections();
    if (el('thBrand')) initTheme();
    if (el('setSave')) initSettings();
    if (el('licInfo')) initLicense();
  }

  /* ── ড্যাশবোর্ড ── */
  function initDashboard() {
    // তারিখ-ফিল্টার — সব সীমা Asia/Dhaka (UTC+6) অনুযায়ী
    function dhakaStr(daysAgo) {
      var d = new Date(Date.now() + 6 * 3600 * 1000 - (daysAgo || 0) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    var preset = '7d';
    function range() {
      if (preset === 'today') return { from: dhakaStr(0), to: dhakaStr(0) };
      if (preset === '30d') return { from: dhakaStr(29), to: dhakaStr(0) };
      if (preset === 'custom') {
        var f = el('dfFrom') ? el('dfFrom').value : '';
        var t = el('dfTo') ? el('dfTo').value : '';
        if (f && t) return { from: f, to: t };
        return { from: dhakaStr(6), to: dhakaStr(0) };
      }
      return { from: dhakaStr(6), to: dhakaStr(0) };
    }
    function load() {
      var r = range();
      api('/api/admin/stats?from=' + encodeURIComponent(r.from) + '&to=' + encodeURIComponent(r.to)).then(function (res) {
        if (!res.ok || !res.data.ok) return;
        var d = res.data;
        var tot = d.totals || {};
        var bs = d.byStatus || {};
        el('stOrders').textContent = bn(tot.orders != null ? tot.orders : d.totalOrders) + T('unit_count');
        el('stRevenue').textContent = taka(tot.revenue != null ? tot.revenue : d.deliveredRevenue);
        if (el('stDelivered')) el('stDelivered').textContent = bn(bs.Delivered || 0) + T('unit_count');
        if (el('stReturned')) el('stReturned').textContent = bn(bs.Returned || 0) + T('unit_count');
        if (el('stPending')) el('stPending').textContent = bn((bs.New || 0) + (bs.Confirmed || 0)) + T('unit_count');
        if (el('stCancelled')) el('stCancelled').textContent = bn(bs.Cancelled || 0) + T('unit_count');
        // সেরা বিক্রিত পণ্য (সিলেক্ট করা সময়সীমা)
        var tp = el('topProdList');
        if (tp) {
          var list = d.topProducts || [];
          tp.innerHTML = list.length ? list.map(function (p, i) {
            return '<div class="minirow"><span class="mrank">' + bn(i + 1) + '</span>' +
              '<div style="flex:1;min-width:0"><b>' + esc(p.name) + '</b><div class="mut sm">' + bn(p.qty) + T('sold_suffix') + '</div></div>' +
              '<b>' + taka(p.revenue) + '</b></div>';
          }).join('') : '<p class="mut">' + esc(T('no_top_products')) + '</p>';
        }
        // স্টক কম (বর্তমান অবস্থা — সময়সীমা নয়)
        var ls = el('lowStockList');
        if (ls) {
          var low = d.lowStock || [];
          ls.innerHTML = low.length ? low.map(function (p) {
            return '<div class="minirow"><div style="flex:1;min-width:0"><b>' + esc(p.name) + '</b></div>' +
              '<span class="st ' + (p.stock <= 0 ? 'bad' : 'wait') + '">' + esc(T('stock_label')) + bn(p.stock) + '</span></div>';
          }).join('') : '<p class="mut">' + esc(T('no_low_stock')) + '</p>';
        }
      });
    }
    var chips = document.querySelectorAll('.dfchip');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        preset = chip.getAttribute('data-preset') || '7d';
        chips.forEach(function (c) { c.classList.toggle('on', c === chip); });
        var box = el('dfCustom');
        if (box) box.hidden = preset !== 'custom';
        if (preset === 'custom') {
          if (el('dfFrom') && !el('dfFrom').value) el('dfFrom').value = dhakaStr(6);
          if (el('dfTo') && !el('dfTo').value) el('dfTo').value = dhakaStr(0);
          return; // কাস্টমে Apply চাপলেই লোড হবে
        }
        load();
      });
    });
    if (el('dfApply')) el('dfApply').addEventListener('click', load);
    load();
  }

  /* ── হোমপেজ সেকশন on/off ── */
  function initSections() {
    var DEFAULTS = { hero: true, trust: true, products: true, identify: true, packages: true, reviews: true, faq: true };
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var cur = {};
      try { cur = JSON.parse((res.data.settings || {}).sections || '{}') || {}; } catch (e) { cur = {}; }
      Object.keys(DEFAULTS).forEach(function (k) {
        var box = el('sec_' + k);
        if (box) box.checked = !(cur[k] === false || cur[k] === '0' || cur[k] === 0);
      });
    });
    el('secSave').addEventListener('click', function () {
      var out = {};
      Object.keys(DEFAULTS).forEach(function (k) {
        var box = el('sec_' + k);
        out[k] = box ? box.checked : true;
      });
      apiJson('/api/admin/settings', 'POST', { sections: JSON.stringify(out) }).then(function (res) {
        setMsg(el('secMsg'), res.ok && res.data.ok ? T('msg_sec_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
  }

  /* ── বিকাশ গেটওয়ে সেটআপ ── */
  function initBkashGateway() {
    function mode() { return el('gwModeGateway').checked ? 'gateway' : 'manual'; }
    function paintMode() { el('gwCredCard').hidden = mode() !== 'gateway'; }
    el('gwModeManual').addEventListener('change', paintMode);
    el('gwModeGateway').addEventListener('change', paintMode);
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      if (s.bkash_pay_mode === 'gateway') el('gwModeGateway').checked = true; else el('gwModeManual').checked = true;
      el('gwEnv').value = s.bkash_env === 'live' ? 'live' : 'sandbox';
      el('gwUsername').value = s.bkash_username || '';
      el('gwPassword').value = s.bkash_password || '';
      el('gwAppKey').value = s.bkash_app_key || '';
      el('gwAppSecret').value = s.bkash_app_secret || '';
      paintMode();
    });
    el('gwTest').addEventListener('click', function () {
      var m = el('gwTestMsg');
      m.style.color = '#5C6B62'; m.textContent = T('gw_testing');
      api('/api/admin/bkash-test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        username: el('gwUsername').value, password: el('gwPassword').value,
        appKey: el('gwAppKey').value, appSecret: el('gwAppSecret').value, env: el('gwEnv').value,
      }) }).then(function (res) {
        var okk = res.ok && res.data.ok;
        m.style.color = okk ? '#2E7D32' : '#B03A3A';
        m.textContent = (res.data && res.data.message) || (okk ? T('gw_test_ok') : T('gw_test_fail'));
      }).catch(function () { m.style.color = '#B03A3A'; m.textContent = T('gw_test_fail'); });
    });
    el('gwSave').addEventListener('click', function () {
      var payload = {
        bkash_pay_mode: mode(),
        bkash_env: el('gwEnv').value,
        bkash_username: el('gwUsername').value.trim(),
        bkash_password: el('gwPassword').value,
        bkash_app_key: el('gwAppKey').value.trim(),
        bkash_app_secret: el('gwAppSecret').value,
      };
      if (payload.bkash_pay_mode === 'gateway' && (!payload.bkash_username || !payload.bkash_password || !payload.bkash_app_key || !payload.bkash_app_secret)) {
        setMsg(el('gwMsg'), T('gw_need_creds'), false);
        return;
      }
      apiJson('/api/admin/settings', 'POST', payload).then(function (res) {
        setMsg(el('gwMsg'), res.ok && res.data.ok ? T('gw_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
  }

  /* ── গেটওয়ে ট্যাব (বিকাশ / নগদ) ── */
  function initGatewayTabs() {
    var tabs = document.querySelectorAll('[data-gwtab]');
    if (!tabs.length) return;
    function show(name) {
      tabs.forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-gwtab') === name); });
      var b = el('gwPaneBkash'), n = el('gwPaneNagad');
      if (b) b.hidden = name !== 'bkash';
      if (n) n.hidden = name !== 'nagad';
      try { sessionStorage.setItem('gw_tab', name); } catch (e) {}
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { show(t.getAttribute('data-gwtab')); }); });
    var start = 'bkash';
    try { start = sessionStorage.getItem('gw_tab') || 'bkash'; } catch (e) {}
    if (location.hash === '#nagad') start = 'nagad';
    if (location.hash === '#bkash') start = 'bkash';
    show(start === 'nagad' ? 'nagad' : 'bkash');
  }

  /* ── নগদ গেটওয়ে সেটআপ ── */
  function pemEncode(derBuffer, label) {
    var bytes = new Uint8Array(derBuffer);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    var b64 = btoa(bin).replace(/.{1,64}/g, '$&\n');
    return '-----BEGIN ' + label + '-----\n' + b64 + '-----END ' + label + '-----';
  }
  function initNagadGateway() {
    initGatewayTabs();
    function mode() { return el('ngModeGateway').checked ? 'gateway' : 'manual'; }
    function paintMode() { el('ngCredCard').hidden = mode() !== 'gateway'; }
    el('ngModeManual').addEventListener('change', paintMode);
    el('ngModeGateway').addEventListener('change', paintMode);
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      if (s.nagad_pay_mode === 'gateway') el('ngModeGateway').checked = true; else el('ngModeManual').checked = true;
      el('ngEnv').value = s.nagad_env === 'live' ? 'live' : 'sandbox';
      el('ngMerchantId').value = s.nagad_merchant_id || '';
      el('ngMerchantNumber').value = s.nagad_merchant_number || '';
      el('ngPrivateKey').value = s.nagad_private_key || '';
      el('ngPublicKey').value = s.nagad_public_key || '';
      paintMode();
    });
    el('ngGenKeys').addEventListener('click', function () {
      var m = el('ngTestMsg');
      m.style.color = '#5C6B62'; m.textContent = T('ng_generating');
      crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-1' }, true, ['sign', 'verify'])
        .then(function (pair) {
          return Promise.all([crypto.subtle.exportKey('pkcs8', pair.privateKey), crypto.subtle.exportKey('spki', pair.publicKey)]);
        })
        .then(function (keys) {
          el('ngPrivateKey').value = pemEncode(keys[0], 'PRIVATE KEY');
          el('ngGenPub').value = pemEncode(keys[1], 'PUBLIC KEY');
          el('ngGenPubWrap').hidden = false;
          m.style.color = '#2E7D32'; m.textContent = T('ng_gen_ok');
        })
        .catch(function () { m.style.color = '#B03A3A'; m.textContent = T('ng_gen_fail'); });
    });
    el('ngTest').addEventListener('click', function () {
      var m = el('ngTestMsg');
      m.style.color = '#5C6B62'; m.textContent = T('gw_testing');
      var body = { env: el('ngEnv').value, merchantId: el('ngMerchantId').value, merchantNumber: el('ngMerchantNumber').value };
      body['privateKey'] = el('ngPrivateKey').value;
      body['publicKey'] = el('ngPublicKey').value;
      api('/api/admin/nagad-test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (res) {
        var okk = res.ok && res.data.ok;
        m.style.color = okk ? '#2E7D32' : '#B03A3A';
        m.textContent = (res.data && res.data.message) || (okk ? T('gw_test_ok') : T('gw_test_fail'));
      }).catch(function () { m.style.color = '#B03A3A'; m.textContent = T('gw_test_fail'); });
    });
    el('ngSave').addEventListener('click', function () {
      var payload = { nagad_pay_mode: mode(), nagad_env: el('ngEnv').value, nagad_merchant_id: el('ngMerchantId').value.trim(), nagad_merchant_number: el('ngMerchantNumber').value.trim() };
      payload['nagad_private_key'] = el('ngPrivateKey').value.trim();
      payload['nagad_public_key'] = el('ngPublicKey').value.trim();
      if (payload.nagad_pay_mode === 'gateway' && (!payload.nagad_merchant_id || !payload['nagad_private_key'] || !payload['nagad_public_key'])) {
        setMsg(el('ngMsg'), T('ng_need'), false);
        return;
      }
      apiJson('/api/admin/settings', 'POST', payload).then(function (res) {
        setMsg(el('ngMsg'), res.ok && res.data.ok ? T('gw_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
  }

  /* ── সাপোর্ট — শুধু WhatsApp নম্বর (কোনো টিকিট সিস্টেম নেই) ── */
  function initSupport() {
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      el('supWa').value = s.support_whatsapp || '';
    });
    el('supSave').addEventListener('click', function () {
      apiJson('/api/admin/settings', 'POST', { support_whatsapp: el('supWa').value.trim() }).then(function (res) {
        setMsg(el('supMsg'), res.ok && res.data.ok ? T('msg_settings_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
  }

  /* ── অর্ডার ── */
  function initCustomers() {
    var ALL = [];
    function render() {
      var q = ((el('custSearch') || {}).value || '').toLowerCase();
      var rows = ALL.filter(function (c) { return !q || (String(c.name || '') + ' ' + (c.phone || '') + ' ' + (c.email || '')).toLowerCase().indexOf(q) >= 0; });
      var cnt = el('custCount');
      if (cnt) cnt.textContent = rows.length + ' total';
      var emp = el('custEmpty');
      if (emp) emp.hidden = rows.length > 0;
      el('custBody').innerHTML = rows.map(function (c, i) {
        return '<tr data-custrow="' + i + '" style="cursor:pointer"><td><b>' + esc(c.name) + '</b>' + (c.guest ? ' <span class="st info">Guest</span>' : '') + '</td>' +
          '<td class="mono">' + esc(c.phone) + '</td>' +
          '<td>' + esc(c.email || '—') + '</td>' +
          '<td>' + esc(String(c.createdAt || '').slice(0, 10)) + '</td>' +
          '<td>' + bn(c.orderCount || 0) + '</td>' +
          '<td><b>' + taka(c.spent || 0) + '</b></td></tr>' +
          '<tr data-custdetail="' + i + '" hidden><td colspan="6" style="background:#FBFCFB"><div class="sm" data-custorders="' + esc(c.phone) + '">Loading orders…</div></td></tr>';
      }).join('');
      el('custBody').querySelectorAll('[data-custrow]').forEach(function (tr) {
        tr.addEventListener('click', function () {
          var i = tr.getAttribute('data-custrow');
          var det = el('custBody').querySelector('[data-custdetail="' + i + '"]');
          if (!det) return;
          det.hidden = !det.hidden;
          if (det.hidden) return;
          var box = det.querySelector('[data-custorders]');
          api('/api/admin/customers?phone=' + encodeURIComponent(box.getAttribute('data-custorders'))).then(function (res) {
            var os = (res.data && res.data.orders) || [];
            box.innerHTML = os.length ? os.map(function (o) {
              return '<div style="display:flex;gap:12px;flex-wrap:wrap;padding:5px 0;border-bottom:1px dashed var(--line)"><b class="mono">' + esc(o.orderNo) + '</b><span>' + esc(o.status) + '</span><span>' + taka(o.total) + '</span><span class="mut">' + esc(o.method || '') + (o.paymentStatus === 'Paid' ? ' · Paid' : '') + '</span><span class="mut">' + esc(String(o.createdAt || '').slice(0, 10)) + '</span></div>';
            }).join('') : 'No orders for this customer.';
          });
        });
      });
    }
    var cs = el('custSearch');
    if (cs) cs.addEventListener('input', render);
    var cc = el('custCsv');
    if (cc) cc.addEventListener('click', function () {
      var csv = 'Name,Phone,Email,Type,Orders,Total Spent,Joined\n' + ALL.map(function (c) {
        return [c.name, c.phone, c.email || '', c.guest ? 'Guest' : 'Registered', c.orderCount || 0, c.spent || 0, String(c.createdAt || '').slice(0, 10)].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
      }).join('\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
      a.download = 'customers.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });
    api('/api/admin/customers').then(function (res) {
      ALL = (res.data && res.data.customers) || [];
      render();
    });
  }

  function initOrders() {
    var all = [];
    var msg = el('ordMsg');
    var loadSeq = 0;
    var saving = {};
    var STATUSES = ['New', 'Confirmed', 'Delivered', 'Cancelled', 'Returned'];
    function matches(o) {
      var f = el('ordFilter').value;
      if (f !== 'all' && o.status !== f) return false;
      var q = el('ordSearch').value.trim().toLowerCase();
      if (!q) return true;
      return (o.orderNo + '' + o.name + '' + o.phone).toLowerCase().indexOf(q) >= 0;
    }
    function render() {
      var list = all.filter(matches);
      el('ordCount').textContent = bn(list.length) + T('ord_count_suffix');
      el('ordEmpty').hidden = list.length > 0;
      el('ordBody').innerHTML = list.map(function (o) {
        var items = (o.items || []).map(function (i) {
          var vt = ordVarText(i);
          return esc(i.name) + ' × ' + bn(i.qty) + (vt ? ' (' + esc(vt) + ')' : '');
        }).join('<br>');
        var pay = o.paymentMethod === 'cod' ? T('pay_cod')
          : (o.paymentMethod === 'bkash' ? T('pay_bkash') : T('pay_nagad')) + '<div class="mut sm">' + esc(T('sender_label')) + esc(o.senderNo) + '<br>TrxID: <span class="mono">' + esc(o.trxId) + '</span></div>';
        if (o.paymentStatus === 'Paid') pay += ' <span class="st ok">PAID ✓</span>';
        else if (o.paymentStatus === 'Pending') pay += ' <span class="st wait">PAYMENT PENDING</span>';
        var sel = '<select class="inp statusel" data-status="' + o.id + '" style="padding:7px 10px"' + (saving[o.id] ? ' disabled' : '') + '>' +
          STATUSES.map(function (s) { return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + esc(T('status_' + s)) + '</option>'; }).join('') + '</select>' + (saving[o.id] ? ' <span class="sm mut">…</span>' : '');
        var courierLine = o.consignmentId
          ? '<div class="sm" style="margin-top:8px;color:#0A5C3B"> ' + (o.courier === 'steadfast' ? 'Steadfast' : 'Pathao') + ': <span class="mono">' + esc(o.consignmentId) + '</span>' + (o.courierStatus ? '<br>' + esc(T('courier_status_label')) + esc(o.courierStatus) : '') + '</div>'
          : '';
        var acts = '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn ghost sm" data-inv="' + o.id + '"> ' + esc(T('btn_invoice')) + '</button>' +
          '<button type="button" class="btn ghost sm" data-csend="' + o.id + '"> ' + esc(T('btn_courier')) + '</button></div>';
        return '<tr><td><label style="display:flex;gap:7px;align-items:flex-start;cursor:pointer"><input type="checkbox" data-invsel="' + o.id + '" style="margin-top:3px"><span><b class="mono">' + esc(o.orderNo) + '</b><div class="mut sm">' + fmtDate(o.createdAt) + '</div></span></label></td>' +
          '<td>' + esc(o.name) + '<div class="mut sm">' + esc(o.phone) + '<br>' + esc(o.address) + (o.note ? '<br>' + esc(T('note_label')) + esc(o.note) : '') + '</div></td>' +
          '<td class="sm">' + items + '</td>' +
          '<td><b>' + taka(o.total) + '</b><div class="mut sm">' + esc(T('delivery_label')) + taka(o.delivery) + '</div></td>' +
          '<td class="sm">' + pay + '</td>' +
          '<td>' + statusChip(o.status) + '</td>' +
          '<td>' + sel + courierLine + acts + '</td></tr>';
      }).join('');
      el('ordBody').querySelectorAll('[data-status]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var id = sel.getAttribute('data-status');
          var newStatus = sel.value;
          // সাথে সাথে পেজে দেখাও (optimistic) — সার্ভারের উত্তরের অপেক্ষায় পুরনো অবস্থা ঝুলে থাকবে না
          for (var i = 0; i < all.length; i++) if (String(all[i].id) === String(id)) all[i].status = newStatus;
          saving[id] = true;
          render();
          apiJson('/api/admin/orders/' + id, 'POST', { status: newStatus }).then(function (res) {
            delete saving[id];
            if (!res.ok || !res.data.ok) { setMsg(msg, (res.data && res.data.message) || T('status_change_failed'), false); load(); return; }
            setMsg(msg, T('status_changed'), true);
            load();
          });
        });
      });
      el('ordBody').querySelectorAll('[data-inv]').forEach(function (b) {
        b.addEventListener('click', function () { window.open('/admin/invoice?ids=' + b.getAttribute('data-inv'), '_blank'); });
      });
      el('ordBody').querySelectorAll('[data-csend]').forEach(function (b) {
        b.addEventListener('click', function () { openCourier(+b.getAttribute('data-csend')); });
      });
    }
    function load() {
      var my = ++loadSeq;
      api('/api/admin/orders').then(function (res) {
        if (my !== loadSeq) return; // পুরনো উত্তরে নতুন অবস্থা মুছে যাবে না
        if (!res.ok || !res.data.ok) { el('ordBody').innerHTML = ''; return; }
        all = res.data.orders || [];
        render();
      });
    }
    // লাইভ আপডেট: পেজ খোলা থাকলেই নতুন অর্ডার/পরিবর্তন নিজে থেকে আসবে — রিফ্রেশ লাগবে না
    var lastTouch = 0;
    el('ordBody').addEventListener('pointerdown', function () { lastTouch = Date.now(); });
    el('ordBody').addEventListener('keydown', function () { lastTouch = Date.now(); });
    setInterval(function () {
      if (document.hidden) return;
      if (Object.keys(saving).length) return;
      if (Date.now() - lastTouch < 5000) return; // ব্যবহারকারী ঠিক এখনই কিছু করছেন — বিরক্ত করা যাবে না
      load();
    }, 20000);
    el('ordFilter').addEventListener('change', render);
    el('ordSearch').addEventListener('input', debounce(render, 200));
    /* ── কুরিয়ার মোডাল ── */
    var cmOrder = null;
    var settingsCache = {};
    api('/api/admin/settings').then(function (res) { if (res.ok && res.data.ok) settingsCache = res.data.settings || {}; });
    function syncWeight() { el('cmWeightWrap').style.display = el('cmCourier').value === 'pathao' ? '' : 'none'; }
    function openCourier(id) {
      cmOrder = null;
      for (var i = 0; i < all.length; i++) if (all[i].id === id) cmOrder = all[i];
      if (!cmOrder) return;
      el('cmOrderInfo').innerHTML = '<b class="mono">' + esc(cmOrder.orderNo) + '</b> — ' + esc(cmOrder.name) + ' · ' + esc(cmOrder.phone) + '<br>' + esc(cmOrder.address) + '<br>' + esc(T('th_total')) + ': ' + taka(cmOrder.total) + (cmOrder.paymentMethod === 'cod' ? ' (COD)' : '');
      var sent = !!cmOrder.consignmentId;
      el('cmForm').style.display = sent ? 'none' : '';
      el('cmSend').style.display = sent ? 'none' : '';
      el('cmStatus').style.display = sent ? '' : 'none';
      el('cmSentInfo').innerHTML = sent
        ? '' + esc(T('courier_sent_already')) + '<br>' + (cmOrder.courier === 'steadfast' ? 'Steadfast' : 'Pathao') + ' · Consignment: <span class="mono">' + esc(cmOrder.consignmentId) + '</span>' + (cmOrder.courierStatus ? '<br>' + esc(T('courier_status_label')) + esc(cmOrder.courierStatus) : '')
        : '';
      el('cmCourier').value = cmOrder.courier || settingsCache.default_courier || 'pathao';
      syncWeight();
      setMsg(el('cmMsg'), '', true);
      el('courierModal').hidden = false;
      el('courierModal').style.display = 'flex';
    }
    function closeCourier() { el('courierModal').hidden = true; el('courierModal').style.display = 'none'; }
    el('cmCourier').addEventListener('change', syncWeight);
    el('cmClose').addEventListener('click', closeCourier);
    el('courierModal').addEventListener('click', function (e) { if (e.target === el('courierModal')) closeCourier(); });
    el('cmSend').addEventListener('click', function () {
      if (!cmOrder) return;
      var oid = cmOrder.id;
      setMsg(el('cmMsg'), T('courier_sending'), true);
      apiJson('/api/admin/courier', 'POST', { orderId: oid, courier: el('cmCourier').value, weight: parseFloat(el('cmWeight').value) || 0.5 }).then(function (res) {
        if (res.ok && res.data.ok) {
          setMsg(el('cmMsg'), '' + T('courier_sent_ok') + '' + res.data.consignmentId, true);
          load();
          setTimeout(function () { openCourier(oid); }, 700);
        } else {
          setMsg(el('cmMsg'), (res.data && res.data.message) || T('courier_failed'), false);
        }
      });
    });
    el('cmStatus').addEventListener('click', function () {
      if (!cmOrder) return;
      var oid = cmOrder.id;
      api('/api/admin/courier?orderId=' + oid).then(function (res) {
        if (res.ok && res.data.ok) {
          setMsg(el('cmMsg'), '' + T('courier_status_label') + res.data.status, true);
          load();
          setTimeout(function () { openCourier(oid); }, 700);
        } else {
          setMsg(el('cmMsg'), (res.data && res.data.message) || T('courier_failed'), false);
        }
      });
    });
    /* ── বাল্ক ইনভয়েস প্রিন্ট ── */
    el('ordPrintSel').addEventListener('click', function () {
      var ids = Array.prototype.map.call(document.querySelectorAll('[data-invsel]:checked'), function (c) { return c.getAttribute('data-invsel'); });
      if (!ids.length) { setMsg(msg, T('print_select_first'), false); return; }
      window.open('/admin/invoice?ids=' + ids.join(','), '_blank');
    });
    load();
  }

  /* ── পণ্য ── */
  function initProducts() {
    var editing = null;
    var allProds = [];
    var images = [];
    var varGroups = [];
    var replaceTarget = -1;
    var existingVideo = false;
    var currentVideoUrl = '';
    var msg = el('pfMsg');

    /* ── Product Creative: প্রথম বক্স ভিডিও (ঐচ্ছিক), পরের ৪টা ছবি ── */
    function renderCreative() {
      var wrap = el('pfCreative');
      if (!wrap) return;
      var vfile = el('pfVideoFile') && el('pfVideoFile').files && el('pfVideoFile').files[0];
      var vremove = el('pfVideoRemove') && el('pfVideoRemove').checked;
      var h = '';
      if (vfile) {
        h += '<div class="cbox filled" data-cvideo="1"><video src="' + URL.createObjectURL(vfile) + '" muted playsinline></video><span class="ctag">Video</span><button type="button" class="crm" data-rmvideo="1" aria-label="Remove video">×</button></div>';
      } else if (existingVideo && !vremove) {
        h += '<div class="cbox filled" data-cvideo="1"><video src="' + esc(currentVideoUrl) + '" muted playsinline preload="metadata"></video><span class="ctag">Video</span><button type="button" class="crm" data-rmvideo="1" aria-label="Remove video">×</button></div>';
      } else {
        h += '<div class="cbox" data-cvideo="1"><span class="plus">+</span><span class="clab">Upload Video</span><span class="copt">(Optional)</span><span class="cmax">Max 40MB</span></div>';
      }
      for (var i = 0; i < 4; i++) {
        if (images[i]) {
          h += '<div class="cbox filled" data-cimg="' + i + '"><img src="' + esc(images[i]) + '" alt=""><span class="cnum">Image ' + (i + 1) + '</span><button type="button" class="crm" data-rmimg="' + i + '" aria-label="Remove image">×</button></div>';
        } else {
          h += '<div class="cbox" data-cimg="' + i + '"><span class="plus">+</span><span class="clab">Upload Image ' + (i + 1) + '</span><span class="cmax">Max 4MB</span></div>';
        }
      }
      wrap.innerHTML = h;
      var vb = wrap.querySelector('[data-cvideo]');
      if (vb) vb.addEventListener('click', function () { el('pfVideoFile').click(); });
      var rv = wrap.querySelector('[data-rmvideo]');
      if (rv) rv.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (el('pfVideoFile').files && el('pfVideoFile').files[0]) el('pfVideoFile').value = '';
        else el('pfVideoRemove').checked = true;
        renderCreative();
      });
      wrap.querySelectorAll('[data-cimg]').forEach(function (box) {
        box.addEventListener('click', function () {
          var idx = +box.getAttribute('data-cimg');
          replaceTarget = images[idx] ? idx : -1;
          el('pfImgFile').click();
        });
      });
      wrap.querySelectorAll('[data-rmimg]').forEach(function (b) {
        b.addEventListener('click', function (ev) {
          ev.stopPropagation();
          images.splice(+b.getAttribute('data-rmimg'), 1);
          renderCreative();
        });
      });
    }
    /* ── Product Variants এডিটর: নাম + কমা-দেওয়া মান ── */
    function renderVariants() {
      var wrap = el('pfVariants');
      if (!wrap) return;
      wrap.innerHTML = varGroups.map(function (g, gi) {
        return '<div class="pf-vgroup">' +
          '<div style="display:flex;gap:8px;align-items:center">' +
          '<input class="inp" data-vname="' + gi + '" placeholder="Variant name (e.g. Size)" value="' + esc(g.name) + '" style="flex:1;min-width:0">' +
          '<button type="button" class="btn ghost sm" data-vdel="' + gi + '" style="border-color:#E7B4B4;color:#B03A3A;flex:none">Remove</button></div>' +
          '<input class="inp" data-vvals="' + gi + '" placeholder="Options, comma separated (e.g. S, M, L, XL)" value="' + esc((g.values || []).join(', ')) + '" style="margin-top:8px">' +
          '</div>';
      }).join('');
      wrap.querySelectorAll('[data-vname]').forEach(function (inp) {
        inp.addEventListener('input', function () { varGroups[+inp.getAttribute('data-vname')].name = inp.value; });
      });
      wrap.querySelectorAll('[data-vvals]').forEach(function (inp) {
        inp.addEventListener('input', function () { varGroups[+inp.getAttribute('data-vvals')].values = splitList(inp.value); });
      });
      wrap.querySelectorAll('[data-vdel]').forEach(function (b) {
        b.addEventListener('click', function () { varGroups.splice(+b.getAttribute('data-vdel'), 1); renderVariants(); });
      });
    }
    function collectVariants() {
      return varGroups.map(function (g) {
        return { name: String(g.name || '').trim(), values: (g.values || []).map(function (x) { return String(x).trim(); }).filter(Boolean) };
      }).filter(function (g) { return g.name && g.values.length; });
    }
    function render() {
      var q = ((el('pfSearch') || {}).value || '').toLowerCase();
      var shown = allProds.filter(function (p) { return (!q || p.name.toLowerCase().indexOf(q) >= 0); });
      el('pfCount').textContent = bn(shown.length) + T('prod_count_suffix');
      el('pfList').innerHTML = shown.map(function (p) {
        var img = (p.images || [])[0] || '';
        return '<div style="display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:var(--radius);padding:10px 12px">' +
          (img ? '<img src="' + esc(img) + '" style="width:52px;height:52px;object-fit:cover;border-radius:8px" alt="">' : '<span style="font-size:1.6rem"></span>') +
          '<div style="flex:1;min-width:0"><b>' + esc(p.name) + '</b><div class="mut sm">' + taka(p.price) + (p.unitLabel ? ' /' + esc(p.unitLabel) : '') + (p.featured ? ' • ' + esc(T('featured_mark')) : '') + '</div></div>' +
          '<span class="st ' + (p.active ? 'ok' : 'bad') + '">' + esc(p.active ? T('active') : T('inactive')) + '</span>' +
          '<div class="rowacts"><button type="button" class="btn ghost sm" data-edit="' + esc(p.id) + '">' + esc(T('btn_edit')) + '</button>' +
          '<button type="button" class="btn ghost sm" data-del="' + esc(p.id) + '" style="border-color:#E7B4B4;color:#B03A3A">' + esc(T('btn_delete')) + '</button></div></div>';
      }).join('') || '<p class="mut">' + esc(T('no_products')) + '</p>';
      el('pfList').querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = allProds.filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0];
          if (p) fillForm(p);
        });
      });
      el('pfList').querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!window.confirm(T('confirm_del_product'))) return;
          api('/api/admin/products/' + encodeURIComponent(b.getAttribute('data-del')), { method: 'DELETE' }).then(function (res) {
            if (!res.ok || !res.data.ok) { setMsg(msg, T('msg_del_failed'), false); return; }
            if (editing === b.getAttribute('data-del')) resetForm();
            setMsg(msg, T('msg_prod_deleted'), true);
            load();
          });
        });
      });
    }
    function pfOpenSheet() {
      var fp = el('pfFormPanel'); if (!fp) return;
      if (window.matchMedia('(max-width: 900px)').matches) {
        fp.classList.add('open');
        var bd = el('pfBackdrop'); if (bd) bd.hidden = false;
        document.body.style.overflow = 'hidden';
        fp.scrollTop = 0;
      } else {
        fp.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    function pfCloseSheet() {
      var fp = el('pfFormPanel'); if (fp) fp.classList.remove('open');
      var bd = el('pfBackdrop'); if (bd) bd.hidden = true;
      document.body.style.overflow = '';
    }
    /* ── দামের একক: পিস / কেজি / কাস্টম (কেজি বাছাই = আগের per-kg আচরণই, per_kg পেছনে সিঙ্ক থাকে) ── */
    function syncUnitUI() {
      var v = el('pfUnit').value;
      el('pfUnitCustomWrap').hidden = v !== 'custom';
      var hint = el('pfUnitHint');
      if (v === 'kg') { hint.hidden = false; hint.textContent = 'প্রতি কেজির দাম'; }
      else if (v === 'custom') { hint.hidden = false; hint.textContent = 'প্রতি ' + (el('pfUnitCustom').value.trim() || 'একক') + '-এর দাম'; }
      else hint.hidden = true;
    }
    function setUnitUI(label) {
      if (label === 'কেজি') { el('pfUnit').value = 'kg'; el('pfUnitCustom').value = ''; }
      else if (!label) { el('pfUnit').value = 'piece'; el('pfUnitCustom').value = ''; }
      else { el('pfUnit').value = 'custom'; el('pfUnitCustom').value = label; }
      syncUnitUI();
    }
    function unitLabelValue() {
      var v = el('pfUnit').value;
      if (v === 'kg') return 'কেজি';
      if (v === 'custom') return el('pfUnitCustom').value.trim().slice(0, 20);
      return '';
    }
    el('pfUnit').addEventListener('change', syncUnitUI);
    el('pfUnitCustom').addEventListener('input', syncUnitUI);
    function fillForm(p) {
      editing = p.id;
      el('pfFormTitle').textContent = T('prod_form_edit');
      var chip = el('pfFormChip');
      chip.hidden = false; chip.textContent = p.id;
      el('pfId').value = p.id; el('pfId').disabled = true;
      el('pfName').value = p.name;
      el('pfPrice').value = p.price;
      setUnitUI(p.unitLabel || (p.perKg ? 'কেজি' : ''));
      el('pfOld').value = p.oldPrice || '';
      el('pfStock').value = p.stock;
      el('pfDesc').value = p.description || '';
      el('pfDetails').value = (p.details || []).join('\n');
      el('pfActive').checked = !!p.active;
      images = (p.images || []).slice(0, 4);
      varGroups = (p.variants || []).map(function (g) { return { name: g.name || '', values: (g.values || []).slice() }; });
      renderVariants();
      currentVideoUrl = p.video || '';
      setVideoState(!!p.video);
      pfOpenSheet();
    }
    window.__pfFillForm = fillForm;
    function setVideoState(has) {
      existingVideo = !!has;
      el('pfVideoFile').value = '';
      el('pfVideoRemove').checked = false;
      renderCreative();
    }
    function resetForm() {
      editing = null;
      el('pfFormTitle').textContent = T('prod_form_new');
      el('pfFormChip').hidden = true;
      ['pfName', 'pfPrice', 'pfOld', 'pfDesc', 'pfDetails'].forEach(function (id) { el(id).value = ''; });
      setUnitUI('');
      el('pfId').value = ''; el('pfId').disabled = false;
      el('pfStock').value = 99;
      el('pfActive').checked = true;
      images = [];
      varGroups = [];
      renderVariants();
      currentVideoUrl = '';
      setVideoState(false);
      pfCloseSheet();
    }
    function load() {
      ['pfSearch'].forEach(function (id) { var n = el(id); if (n && !n.dataset.wired) { n.dataset.wired = '1'; n.addEventListener('input', render); n.addEventListener('change', render); } });
      return api('/api/admin/products').then(function (res) {
        if (res.ok && res.data.ok) allProds = res.data.products || [];
        render();
      });
    }
    el('pfImgFile').addEventListener('change', function () {
      var files = Array.prototype.slice.call(el('pfImgFile').files || []);
      if (!files.length) { replaceTarget = -1; return; }
      if (replaceTarget < 0 && images.length >= 4) { setMsg(msg, 'Maximum 4 images — remove one first.', false); replaceTarget = -1; el('pfImgFile').value = ''; return; }
      if (files.some(function (f) { return f.size > 4 * 1024 * 1024; })) { setMsg(msg, 'Image too large — maximum 4MB per image.', false); replaceTarget = -1; el('pfImgFile').value = ''; return; }
      setMsg(msg, 'Uploading image…', true);
      var chain = Promise.resolve();
      files.forEach(function (file) {
        chain = chain.then(function () {
          return uploadImageFile(file).then(function (url) {
            if (replaceTarget >= 0) { images[replaceTarget] = url; replaceTarget = -1; }
            else if (images.length < 4) images.push(url);
            renderCreative();
          });
        });
      });
      chain.then(function () { setMsg(msg, 'Image uploaded ✓ — now save the product.', true); })
        .catch(function () { setMsg(msg, 'Image upload failed — please try again.', false); });
      el('pfImgFile').value = '';
    });
    el('pfVideoFile').addEventListener('change', function () { renderCreative(); });
    var pva = el('pfVarAdd');
    if (pva) pva.addEventListener('click', function () {
      if (varGroups.length >= 6) { setMsg(msg, 'Maximum 6 variant groups.', false); return; }
      varGroups.push({ name: '', values: [] });
      renderVariants();
    });
    function splitList(v) { return v.split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
    // কভার ভিডিও আপলোড — ফাইল → base64 → ৬০,০০০ অক্ষরের চাংক, ১০টা করে গ্রুপে পাঠাই
    function uploadVideo(pid, file) {
      return new Promise(function (resolve) {
        if (!/^video\/(mp4|webm)$/.test(file.type)) { setMsg(msg, T('video_bad_type'), false); resolve(false); return; }
        if (file.size > 40 * 1024 * 1024) { setMsg(msg, T('video_too_large'), false); resolve(false); return; }
        var reader = new FileReader();
        reader.onload = function () {
          var b64 = String(reader.result).split(',')[1] || '';
          var chunks = [];
          for (var i = 0; i < b64.length; i += 60000) chunks.push(b64.slice(i, i + 60000));
          setMsg(msg, T('video_uploading') + ' (0/' + chunks.length + ')', true);
          apiJson('/api/admin/products/video', 'POST', { productId: pid, mime: file.type, start: true }).then(function (r0) {
            if (!r0.ok || !r0.data.ok) { setMsg(msg, (r0.data && r0.data.message) || T('msg_save_failed'), false); resolve(false); return; }
            var idx = 0;
            function nextGroup() {
              if (idx >= chunks.length) {
                apiJson('/api/admin/products/video', 'POST', { productId: pid, final: true, size: file.size }).then(function (rf) {
                  if (rf.ok && rf.data.ok) { setMsg(msg, T('video_uploaded'), true); resolve(true); }
                  else { setMsg(msg, (rf.data && rf.data.message) || T('msg_save_failed'), false); resolve(false); }
                });
                return;
              }
              var group = chunks.slice(idx, idx + 10);
              apiJson('/api/admin/products/video', 'POST', { productId: pid, startIdx: idx, chunks: group }).then(function (rg) {
                if (!rg.ok || !rg.data.ok) { setMsg(msg, (rg.data && rg.data.message) || T('msg_save_failed'), false); resolve(false); return; }
                idx += group.length;
                setMsg(msg, T('video_uploading') + ' (' + idx + '/' + chunks.length + ')', true);
                nextGroup();
              });
            }
            nextGroup();
          });
        };
        reader.onerror = function () { resolve(false); };
        reader.readAsDataURL(file);
      });
    }
    el('pfSave').addEventListener('click', function () {
      // categoryId/order/featured না পাঠালে
      // সার্ভার এডিটে আগের মান রাখে, নতুন পণ্যে ডিফল্ট ('' / 0 / false) বসায়।
      var payload = {
        name: el('pfName').value,
        price: Number(el('pfPrice').value),
        oldPrice: el('pfOld').value === '' ? null : Number(el('pfOld').value),
        description: el('pfDesc').value,
        images: images.slice(0, 4),
        variants: collectVariants(),
        unitLabel: unitLabelValue(),
        perKg: unitLabelValue() === 'কেজি',
        details: el('pfDetails').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean),
        stock: Number(el('pfStock').value),
        active: el('pfActive').checked,
      };
      var req = editing
        ? apiJson('/api/admin/products/' + encodeURIComponent(editing), 'PUT', payload)
        : apiJson('/api/admin/products', 'POST', Object.assign({ id: el('pfId').value.trim() }, payload));
      req.then(function (res) {
        if (!res.ok || !res.data.ok) { setMsg(msg, (res.data && res.data.message) || T('msg_save_failed'), false); return; }
        var savedId = (res.data.product && res.data.product.id) || editing;
        var vfile = el('pfVideoFile').files && el('pfVideoFile').files[0];
        var vremove = el('pfVideoRemove').checked;
        function finish() { setMsg(msg, T('msg_prod_saved'), true); resetForm(); load(); }
        if (savedId && vremove && !vfile) {
          api('/api/admin/products/video?id=' + encodeURIComponent(savedId), { method: 'DELETE' }).then(function () { finish(); });
        } else if (savedId && vfile) {
          uploadVideo(savedId, vfile).then(function () { finish(); });
        } else {
          finish();
        }
      });
    });
    var pc = el('pfClose'); if (pc) pc.addEventListener('click', pfCloseSheet);
    var pb = el('pfBackdrop'); if (pb) pb.addEventListener('click', pfCloseSheet);
    var nt = el('pfNewTop');
    if (nt) nt.addEventListener('click', function () { resetForm(); pfOpenSheet(); });
    renderVariants();
    renderCreative();
    load();
  }

  /* ── প্রোডাক্ট SEO ── */
  function initSeo() {
    var allProds = [];
    var selected = null;
    var msg = el('seoMsg');
    function renderList() {
      var q = ((el('seoSearch') || {}).value || '').toLowerCase();
      var shown = allProds.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; });
      el('seoCount').textContent = bn(shown.length) + T('prod_count_suffix');
      el('seoList').innerHTML = shown.map(function (p) {
        var img = (p.images || [])[0] || '';
        var has = !!((p.seoTitle || '').trim() || (p.seoDesc || '').trim());
        return '<div data-seo-pick="' + esc(p.id) + '" style="display:flex;gap:12px;align-items:center;border:1px solid ' + (selected === p.id ? 'var(--brand)' : 'var(--line)') + ';border-radius:var(--radius);padding:10px 12px;cursor:pointer' + (selected === p.id ? ';background:#F6FBF7' : '') + '">' +
          (img ? '<img src="' + esc(img) + '" style="width:44px;height:44px;object-fit:cover;border-radius:8px" alt="">' : '<span style="font-size:1.4rem"></span>') +
          '<div style="flex:1;min-width:0"><b>' + esc(p.name) + '</b><div class="mut sm">' + taka(p.price) + '</div></div>' +
          '<span class="st ' + (has ? 'ok' : 'info') + '">' + (has ? 'SEO set' : 'Auto') + '</span></div>';
      }).join('') || '<p class="mut">' + esc(T('no_products')) + '</p>';
      el('seoList').querySelectorAll('[data-seo-pick]').forEach(function (row) {
        row.addEventListener('click', function () {
          var p = allProds.filter(function (x) { return x.id === row.getAttribute('data-seo-pick'); })[0];
          if (p) select(p);
        });
      });
    }
    function select(p) {
      selected = p.id;
      el('seoFormChip').hidden = false;
      el('seoFormChip').textContent = p.id;
      el('seoProdName').textContent = p.name;
      el('seoTitle').value = p.seoTitle || '';
      el('seoDesc').value = p.seoDesc || '';
      el('seoSave').disabled = false;
      setMsg(msg, '', true);
      renderList();
    }
    function load() {
      api('/api/admin/products').then(function (res) {
        if (res.ok && res.data.ok) allProds = res.data.products || [];
        renderList();
      });
    }
    var ss = el('seoSearch');
    if (ss) ss.addEventListener('input', renderList);
    el('seoSave').addEventListener('click', function () {
      var p = allProds.filter(function (x) { return x.id === selected; })[0];
      if (!p) { setMsg(msg, 'Select a product first.', false); return; }
      var payload = {
        name: p.name, categoryId: p.categoryId, price: p.price, oldPrice: p.oldPrice,
        description: p.description, images: p.images, sizes: p.sizes, colors: p.colors,
        stock: p.stock, order: p.order, featured: p.featured, active: p.active,
        seoTitle: el('seoTitle').value, seoDesc: el('seoDesc').value,
      };
      apiJson('/api/admin/products/' + encodeURIComponent(p.id), 'PUT', payload).then(function (res) {
        if (!res.ok || !res.data.ok) { setMsg(msg, (res.data && res.data.message) || T('msg_save_failed'), false); return; }
        p.seoTitle = payload.seoTitle;
        p.seoDesc = payload.seoDesc;
        setMsg(msg, 'SEO saved ✓ — this product page now uses these in Google results.', true);
        renderList();
      });
    });
    load();
  }

  /* ── ক্যাটাগরি ── */
  function initPackages() {
    var editing = null;
    var allPkgs = [];
    var allProds = [];
    var msg = el('pkgMsg');

    function renderItemsEditor(selected) {
      var sel = {};
      (selected || []).forEach(function (it) { sel[it.id] = it.kg; });
      // ক্রম: আগে যেগুলো প্যাকেজে নেই (ফাঁকা), শেষে যেগুলো ইতিমধ্যে প্যাকেজে আছে (টিক দেওয়া)
      var ordered = allProds.slice().sort(function (a, b) {
        var ao = sel[a.id] != null ? 1 : 0;
        var bo = sel[b.id] != null ? 1 : 0;
        return ao - bo;
      });
      el('pkgItems').innerHTML = ordered.map(function (pr) {
        var on = sel[pr.id] != null;
        return '<label style="display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)">' +
          '<input type="checkbox" data-pkgitem="' + esc(pr.id) + '"' + (on ? ' checked' : '') + '> <span style="flex:1">' + esc(pr.name) + '</span>' +
          '<input class="inp" type="number" step="0.5" min="0" value="' + (on ? sel[pr.id] : 1) + '" data-pkgkg="' + esc(pr.id) + '" style="width:90px"> কেজি</label>';
      }).join('') || '<p class="mut">আগে প্রোডাক্ট যোগ করুন।</p>';
    }
    function collectItems() {
      var out = [];
      el('pkgItems').querySelectorAll('[data-pkgitem]').forEach(function (cb) {
        if (!cb.checked) return;
        var kgInp = el('pkgItems').querySelector('[data-pkgkg="' + cb.getAttribute('data-pkgitem') + '"]');
        out.push({ id: cb.getAttribute('data-pkgitem'), kg: Math.max(0, Number(kgInp && kgInp.value) || 0) });
      });
      return out;
    }
    function render() {
      el('pkgCount').textContent = bn(allPkgs.length) + 'টি';
      el('pkgList').innerHTML = allPkgs.map(function (pk) {
        return '<div class="ctrow">' +
          '<div class="ctrow-top">' +
          (pk.image ? '<img src="' + esc(pk.image) + '" alt="">' : '<span style="font-size:1.6rem">🎁</span>') +
          '<div class="ctrow-name"><b>' + esc(pk.name) + '</b><div class="mut sm">' + taka(pk.price) + (pk.oldPrice ? ' • আগের ' + taka(pk.oldPrice) : '') + (pk.kg ? ' • ' + bn(pk.kg) + ' কেজি' : '') + '</div></div>' +
          '<span class="st ' + (pk.active ? 'ok' : 'bad') + '">' + esc(pk.active ? T('active') : T('inactive')) + '</span>' +
          '</div>' +
          '<div class="ctrow-acts"><button type="button" class="btn ghost sm" data-pkgedit="' + esc(pk.id) + '">' + esc(T('btn_edit')) + '</button>' +
          '<button type="button" class="btn ghost sm" data-pkgdel="' + esc(pk.id) + '" style="border-color:#E7B4B4;color:#B03A3A">' + esc(T('btn_delete')) + '</button></div></div>';
      }).join('') || '<p class="mut">কোনো প্যাকেজ নেই — নতুন প্যাকেজ যোগ করুন।</p>';
      el('pkgList').querySelectorAll('[data-pkgedit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var pk = allPkgs.filter(function (x) { return x.id === b.getAttribute('data-pkgedit'); })[0];
          if (pk) fillForm(pk);
        });
      });
      el('pkgList').querySelectorAll('[data-pkgdel]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!window.confirm(T('confirm_delete'))) return;
          api('/api/admin/packages/' + encodeURIComponent(b.getAttribute('data-pkgdel')), { method: 'DELETE' }).then(function (res) {
            if (!res.ok || !res.data.ok) { setMsg(msg, T('msg_del_failed'), false); return; }
            if (editing === b.getAttribute('data-pkgdel')) resetForm();
            setMsg(msg, T('msg_deleted'), true);
            load();
          });
        });
      });
    }
    function fillForm(pk) {
      editing = pk.id;
      el('pkgFormTitle').textContent = 'প্যাকেজ এডিট';
      el('pkgId').value = pk.id; el('pkgId').disabled = true;
      el('pkgName').value = pk.name;
      el('pkgContents').value = pk.contents || '';
      el('pkgKg').value = pk.kg || '';
      el('pkgPrice').value = pk.price;
      el('pkgOld').value = pk.oldPrice || '';
      el('pkgBadge').value = pk.badge || '';
      el('pkgDesc').value = pk.desc || '';
      el('pkgImage').value = pk.image || '';
      el('pkgOrder').value = pk.order || 0;
      el('pkgActive').checked = !!pk.active;
      renderItemsEditor(pk.items || []);
    }
    function resetForm() {
      editing = null;
      el('pkgFormTitle').textContent = 'নতুন প্যাকেজ';
      ['pkgId', 'pkgName', 'pkgContents', 'pkgKg', 'pkgPrice', 'pkgOld', 'pkgBadge', 'pkgDesc', 'pkgImage'].forEach(function (id) { el(id).value = ''; });
      el('pkgId').disabled = false;
      el('pkgOrder').value = 0;
      el('pkgActive').checked = true;
      renderItemsEditor([]);
    }
    function load() {
      return Promise.all([api('/api/admin/packages'), api('/api/admin/products')]).then(function (rs) {
        if (rs[0].ok && rs[0].data.ok) allPkgs = rs[0].data.packages || [];
        if (rs[1].ok && rs[1].data.ok) allProds = rs[1].data.products || [];
        render();
        if (!editing) renderItemsEditor([]);
      });
    }
    bindImageUpload('pkgImageFile', 'pkgImage', 'pkgImagePrev', 'pkgImageState');
    el('pkgSave').addEventListener('click', function () {
      var payload = {
        name: el('pkgName').value,
        contents: el('pkgContents').value,
        kg: Number(el('pkgKg').value) || 0,
        price: Number(el('pkgPrice').value),
        oldPrice: el('pkgOld').value === '' ? null : Number(el('pkgOld').value),
        badge: el('pkgBadge').value,
        description: el('pkgDesc').value,
        image: el('pkgImage').value,
        items: collectItems(),
        order: Number(el('pkgOrder').value),
        active: el('pkgActive').checked,
      };
      var req = editing
        ? apiJson('/api/admin/packages/' + encodeURIComponent(editing), 'PUT', payload)
        : apiJson('/api/admin/packages', 'POST', Object.assign({ id: el('pkgId').value.trim() }, payload));
      req.then(function (res) {
        if (!res.ok || !res.data.ok) { setMsg(msg, (res.data && res.data.message) || T('msg_save_failed'), false); return; }
        setMsg(msg, 'প্যাকেজ সেভ হয়েছে ✓', true);
        resetForm();
        load();
      });
    });
    el('pkgCancel').addEventListener('click', resetForm);
    var nt = el('pkgNewTop');
    if (nt) nt.addEventListener('click', resetForm);
    load();
  }

  /* ── কন্টেন্ট ── */
  function initContent() {
    document.querySelectorAll('.adm-main .card.panel').forEach(function (card, idx) {
      var ph = card.querySelector('.ph');
      if (!ph) return;
      ph.style.cursor = 'pointer';
      var chev = document.createElement('button');
      chev.type = 'button';
      chev.className = 'acc-chev';
      chev.setAttribute('aria-label', 'Expand or collapse section');
      chev.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"></polyline></svg>';
      ph.appendChild(chev);
      if (idx > 0) card.classList.add('acc-closed');
      ph.addEventListener('click', function () {
        card.classList.toggle('acc-closed');
      });
    });
    var content = { reviews: [], faqs: [], pages: [] };
    var rvEdit = null, fqEdit = null;
    bindImageUpload('rvImageFile', 'rvImage', 'rvImagePrev', 'rvImageState');
    bindImageUpload('setPopupImageFile', 'setPopupImage', 'setPopupImagePrev', 'setPopupImageState');
    // ট্রাস্ট আইটেম ও চেনার উপায় — রো-ভিত্তিক এডিটর (আগে raw JSON textarea ছিল; ডেটা একই settings key-তে একই JSON আকারেই সেভ হয়)
    var trustData = [], identData = [];
    function parseJsonArr(v) { try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function rowBoxCss() { return 'border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px;margin-bottom:10px'; }
    function rowDelHtml() { return '<div style="text-align:right;margin-top:8px"><button type="button" class="btn ghost sm" data-del style="border-color:#E7B4B4;color:#B03A3A">মুছুন</button></div>'; }
    function renderTrustRows() {
      var box = el('cnTrustList'); if (!box) return;
      box.innerHTML = trustData.map(function (it, i) {
        return '<div style="' + rowBoxCss() + '">' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<div class="field" style="flex:2;min-width:150px;margin:0"><label>শিরোনাম</label><input class="inp" data-tk="title" data-ti="' + i + '" value="' + esc(it.title || '') + '"></div>' +
          '<div class="field" style="flex:2;min-width:150px;margin:0"><label>ছোট বিবরণ</label><input class="inp" data-tk="sub" data-ti="' + i + '" value="' + esc(it.sub || '') + '"></div>' +
          '<div class="field" style="flex:1;min-width:110px;margin:0"><label>আইকনের নাম (icon)</label><input class="inp" data-tk="icon" data-ti="' + i + '" value="' + esc(it.icon || '') + '" placeholder="ঐচ্ছিক"></div>' +
          '</div>' + rowDelHtml() + '</div>';
      }).join('') || '<p class="mut sm">কোনো আইটেম নেই — নিচের বাটনে আইটেম যোগ করুন।</p>';
      box.querySelectorAll('[data-tk]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var it = trustData[+inp.getAttribute('data-ti')]; if (!it) return;
          var k = inp.getAttribute('data-tk');
          if (k === 'icon') { if (inp.value) it.icon = inp.value; else delete it.icon; }
          else it[k] = inp.value;
        });
      });
      box.querySelectorAll('[data-del]').forEach(function (b, i) {
        b.addEventListener('click', function () { trustData.splice(i, 1); renderTrustRows(); });
      });
    }
    function renderIdentRows() {
      var box = el('cnIdentifyList'); if (!box) return;
      box.innerHTML = identData.map(function (pt, i) {
        var img = pt.img || '';
        return '<div style="' + rowBoxCss() + '">' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">' +
          '<div class="field" style="flex:1;min-width:170px;margin:0"><label>শিরোনাম</label><input class="inp" data-ik="t" data-ii="' + i + '" value="' + esc(pt.t || '') + '"></div>' +
          '<div class="field" style="margin:0"><label>ছবি</label><div style="display:flex;gap:10px;align-items:center">' +
          '<img data-iprev="' + i + '" alt="" src="' + esc(img) + '" style="width:72px;height:54px;object-fit:cover;border-radius:8px;border:1px solid var(--line)' + (img ? '' : ';display:none') + '">' +
          '<label class="btn ghost sm" style="cursor:pointer">📷 ছবি বদলান<input type="file" accept="image/*" hidden data-ifile="' + i + '"></label>' +
          '<span class="sm mut" data-istate="' + i + '"></span></div></div>' +
          '</div>' +
          '<div class="field" style="margin:10px 0 0"><label>বিবরণ</label><textarea class="inp" rows="2" data-ik="d" data-ii="' + i + '">' + esc(pt.d || '') + '</textarea></div>' +
          rowDelHtml() + '</div>';
      }).join('') || '<p class="mut sm">কোনো পয়েন্ট নেই — নিচের বাটনে পয়েন্ট যোগ করুন।</p>';
      box.querySelectorAll('[data-ik]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var pt = identData[+inp.getAttribute('data-ii')]; if (!pt) return;
          pt[inp.getAttribute('data-ik')] = inp.value;
        });
      });
      box.querySelectorAll('[data-ifile]').forEach(function (f) {
        f.addEventListener('change', function () {
          var file = f.files[0]; if (!file) return;
          var i = +f.getAttribute('data-ifile');
          var st = box.querySelector('[data-istate="' + i + '"]');
          if (st) st.textContent = 'আপলোড হচ্ছে…';
          uploadImageFile(file).then(function (url) {
            if (identData[i]) identData[i].img = url;
            var pv = box.querySelector('[data-iprev="' + i + '"]');
            if (pv) { pv.src = url; pv.style.display = ''; }
            if (st) st.textContent = 'আপলোড হয়েছে ✓ — নিচে সেভ করুন।';
          }).catch(function () { if (st) st.textContent = 'আপলোড হয়নি — আবার চেষ্টা করুন।'; });
          f.value = '';
        });
      });
      box.querySelectorAll('[data-del]').forEach(function (b, i) {
        b.addEventListener('click', function () { identData.splice(i, 1); renderIdentRows(); });
      });
    }
    var tAdd = el('cnTrustAdd');
    if (tAdd) tAdd.addEventListener('click', function () { trustData.push({ title: '', sub: '' }); renderTrustRows(); });
    var iAdd = el('cnIdentifyAdd');
    if (iAdd) iAdd.addEventListener('click', function () { identData.push({ t: '', d: '', img: '' }); renderIdentRows(); });
    // হোমপেজ কন্টেন্ট (settings থেকে) — গুড় ল্যান্ডিংয়ের ফিল্ড
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      el('cnHeroTitle').value = s.hero_title || '';
      el('cnHeroSub').value = s.hero_sub || '';
      el('cnSecTitleProducts').value = s.sec_title_products || '';
      el('cnSecTitlePackages').value = s.sec_title_packages || '';
      el('cnSecTitleIdentify').value = s.sec_title_identify || '';
      el('cnSecTitleReviews').value = s.sec_title_reviews || '';
      el('cnSecTitleFaq').value = s.sec_title_faq || '';
      trustData = parseJsonArr(s.trust_items);
      identData = parseJsonArr(s.identify_points);
      renderTrustRows();
      renderIdentRows();
      el('setPopupEnabled').value = s.popup_enabled === '1' ? '1' : '0';
      el('setPopupImage').value = s.popup_image || '';
      el('setPopupTitle').value = s.popup_title || '';
      el('setPopupSub').value = s.popup_sub || '';
      el('setPopupLink').value = s.popup_link || '';
      refreshImgPreviews();
    });
    el('cnSave').addEventListener('click', function () {
      apiJson('/api/admin/settings', 'POST', {
        hero_title: el('cnHeroTitle').value,
        hero_sub: el('cnHeroSub').value,
        sec_title_products: el('cnSecTitleProducts').value,
        sec_title_packages: el('cnSecTitlePackages').value,
        sec_title_identify: el('cnSecTitleIdentify').value,
        sec_title_reviews: el('cnSecTitleReviews').value,
        sec_title_faq: el('cnSecTitleFaq').value,
        trust_items: JSON.stringify(trustData),
        identify_points: JSON.stringify(identData),
      }).then(function (res) {
        setMsg(el('cnMsg'), res.ok && res.data.ok ? T('msg_home_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
    el('setSave3').addEventListener('click', function () {
      apiJson('/api/admin/settings', 'POST', {
        popup_enabled: el('setPopupEnabled').value,
        popup_image: el('setPopupImage').value,
        popup_title: el('setPopupTitle').value,
        popup_sub: el('setPopupSub').value,
        popup_link: el('setPopupLink').value,
      }).then(function (res) {
        setMsg(el('setMsg3'), res.ok && res.data.ok ? T('msg_settings_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
    function renderLists() {
      el('rvCount').textContent = bn(content.reviews.length) + T('unit_count');
      el('rvList').innerHTML = content.reviews.map(function (r) {
        var stars = '';
        for (var i = 0; i < 5; i++) stars += i < r.rating ? '' : '';
        return '<div style="border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px;display:flex;gap:12px;align-items:flex-start">' +
          '<div style="flex:1"><b>' + esc(r.name) + '</b> <span style="color:var(--accent)">' + stars + '</span>' +
          '<div class="mut sm">' + esc(r.text) + '</div></div>' +
          '<span class="st ' + (r.active ? 'ok' : 'bad') + '">' + esc(r.active ? T('active') : T('inactive')) + '</span>' +
          '<div class="rowacts"><button type="button" class="btn ghost sm" data-rvedit="' + r.id + '">' + esc(T('btn_edit')) + '</button>' +
          '<button type="button" class="btn ghost sm" data-rvdel="' + r.id + '" style="border-color:#E7B4B4;color:#B03A3A">' + esc(T('btn_delete')) + '</button></div></div>';
      }).join('') || '<p class="mut">' + esc(T('no_reviews')) + '</p>';
      el('fqCount').textContent = bn(content.faqs.length) + T('unit_count');
      el('fqList').innerHTML = content.faqs.map(function (f) {
        return '<div style="border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px;display:flex;gap:12px;align-items:flex-start">' +
          '<div style="flex:1"><b>' + esc(f.q) + '</b><div class="mut sm">' + esc(f.a) + '</div></div>' +
          '<span class="st ' + (f.active ? 'ok' : 'bad') + '">' + esc(f.active ? T('active') : T('inactive')) + '</span>' +
          '<div class="rowacts"><button type="button" class="btn ghost sm" data-fqedit="' + f.id + '">' + esc(T('btn_edit')) + '</button>' +
          '<button type="button" class="btn ghost sm" data-fqdel="' + f.id + '" style="border-color:#E7B4B4;color:#B03A3A">' + esc(T('btn_delete')) + '</button></div></div>';
      }).join('') || '<p class="mut">' + esc(T('no_faqs')) + '</p>';
      el('rvList').querySelectorAll('[data-rvedit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var r = content.reviews.filter(function (x) { return x.id === +b.getAttribute('data-rvedit'); })[0];
          if (!r) return;
          rvEdit = r.id;
          el('rvName').value = r.name; el('rvText').value = r.text; el('rvRating').value = String(r.rating); el('rvActive').checked = !!r.active; el('rvRole').value = r.city || r.role || ''; el('rvImage').value = r.image || ''; refreshImgPreviews();
        });
      });
      el('rvList').querySelectorAll('[data-rvdel]').forEach(function (b) {
        b.addEventListener('click', function () { delContent('review', +b.getAttribute('data-rvdel'), el('rvMsg')); });
      });
      el('fqList').querySelectorAll('[data-fqedit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = content.faqs.filter(function (x) { return x.id === +b.getAttribute('data-fqedit'); })[0];
          if (!f) return;
          fqEdit = f.id;
          el('fqQ').value = f.q; el('fqA').value = f.a; el('fqActive').checked = !!f.active;
        });
      });
      el('fqList').querySelectorAll('[data-fqdel]').forEach(function (b) {
        b.addEventListener('click', function () { delContent('faq', +b.getAttribute('data-fqdel'), el('fqMsg')); });
      });
    }
    function delContent(kind, id, msgEl) {
      if (!window.confirm(T('confirm_delete'))) return;
      apiJson('/api/admin/content', 'POST', { kind: kind, op: 'delete', id: id }).then(function (res) {
        setMsg(msgEl, res.ok && res.data.ok ? T('msg_deleted') : T('msg_del_failed'), !!(res.ok && res.data.ok));
        loadContent();
      });
    }
    function loadContent() {
      api('/api/admin/content').then(function (res) {
        if (res.ok && res.data.ok) {
          content = { reviews: res.data.reviews || [], faqs: res.data.faqs || [], pages: res.data.pages || [] };
          renderLists();
        }
      });
    }
    el('rvSave').addEventListener('click', function () {
      apiJson('/api/admin/content', 'POST', {
        kind: 'review', op: 'upsert', id: rvEdit || 0,
        name: el('rvName').value, text: el('rvText').value, role: '', city: el('rvRole').value, image: el('rvImage').value,
        rating: Number(el('rvRating').value), active: el('rvActive').checked,
      }).then(function (res) {
        setMsg(el('rvMsg'), res.ok && res.data.ok ? T('msg_rev_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
        if (res.ok && res.data.ok) { rvEdit = null; el('rvName').value = ''; el('rvText').value = ''; el('rvRole').value = ''; el('rvImage').value = ''; refreshImgPreviews(); loadContent(); }
      });
    });
    el('rvCancel').addEventListener('click', function () { rvEdit = null; el('rvName').value = ''; el('rvText').value = ''; el('rvRole').value = ''; el('rvImage').value = ''; refreshImgPreviews(); });
    el('fqSave').addEventListener('click', function () {
      apiJson('/api/admin/content', 'POST', {
        kind: 'faq', op: 'upsert', id: fqEdit || 0,
        q: el('fqQ').value, a: el('fqA').value, active: el('fqActive').checked,
      }).then(function (res) {
        setMsg(el('fqMsg'), res.ok && res.data.ok ? T('msg_faq_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
        if (res.ok && res.data.ok) { fqEdit = null; el('fqQ').value = ''; el('fqA').value = ''; loadContent(); }
      });
    });
    el('fqCancel').addEventListener('click', function () { fqEdit = null; el('fqQ').value = ''; el('fqA').value = ''; });
    loadContent();
  }

  /* ── তথ্য পেজ ── */
  function initPages() {
    var pages = [];
    function fillPage() {
      var slug = el('pgSlug').value;
      var p = pages.filter(function (x) { return x.slug === slug; })[0];
      el('pgTitle').value = p ? p.title : '';
      el('pgBody').value = p ? p.body : '';
    }
    function load() {
      api('/api/admin/content').then(function (res) {
        if (res.ok && res.data.ok) { pages = res.data.pages || []; fillPage(); }
      });
    }
    document.querySelectorAll('[data-fmt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ta = el('pgBody');
        var kind = b.getAttribute('data-fmt');
        var st = ta.selectionStart || 0, en = ta.selectionEnd || 0;
        var sel = ta.value.slice(st, en) || 'text';
        var ins = kind === 'bold' ? '**' + sel + '**' : kind === 'h' ? '## ' + sel : '- ' + sel;
        ta.value = ta.value.slice(0, st) + ins + ta.value.slice(en);
        ta.focus();
      });
    });
    function syncPreview() {
      var slug = el('pgSlug').value;
      var pv = el('pgPreview');
      if (pv) pv.href = slug === 'about' ? '/about' : '/policy?slug=' + encodeURIComponent(slug);
    }
    el('pgSlug').addEventListener('change', syncPreview);
    syncPreview();
    el('pgSlug').addEventListener('change', fillPage);
    el('pgSave').addEventListener('click', function () {
      apiJson('/api/admin/content', 'POST', {
        kind: 'page', op: 'upsert', slug: el('pgSlug').value,
        title: el('pgTitle').value, body: el('pgBody').value,
      }).then(function (res) {
        setMsg(el('pgMsg'), res.ok && res.data.ok ? T('msg_page_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
        if (res.ok && res.data.ok) load();
      });
    });
    load();
  }

  /* ── থিম স্টুডিও ── */
  // গুড়ের সারফেস ডিফল্ট (THEME_FIX.md) — parity পোর্টে এই দুটো ধ্রুবক হারিয়ে গিয়েছিল, ফিরিয়ে আনা হলো
  var GUR_SURFACE = { bg: '#131211', surface: '#1A1815', surface2: '#221D10', text: '#ECE5D3', muted: '#B9AD8D', border: '#3A3319' };
  var SURFACE_FIELDS = [
    { key: 'bg', inp: 'thBg', hex: 'thBgHex' },
    { key: 'surface', inp: 'thSurface', hex: 'thSurfaceHex' },
    { key: 'surface2', inp: 'thSurface2', hex: 'thSurface2Hex' },
    { key: 'text', inp: 'thText', hex: 'thTextHex' },
    { key: 'muted', inp: 'thMuted', hex: 'thMutedHex' },
    { key: 'border', inp: 'thBorder', hex: 'thBorderHex' },
  ];
  function shade(hex, pct) {
    // pct < 0: কালোর দিকে, pct > 0: সাদার দিকে
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var t = pct < 0 ? 0 : 255;
    var p = Math.abs(pct) / 100;
    r = Math.round((t - r) * p) + r; g = Math.round((t - g) * p) + g; b = Math.round((t - b) * p) + b;
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
  }
  function initTheme() {
    var cur = { brand: '#D4AF37', dark: '#A8842C', accent: '#D4AF37', soft: '#221E18', radius: 10, font: 'hind-siliguri', palette: 'custom' };
    for (var gk in GUR_SURFACE) cur[gk] = GUR_SURFACE[gk];
    function paint() {
      el('thBrand').value = cur.brand; el('thBrandHex').value = cur.brand;
      el('thAccent').value = cur.accent; el('thAccentHex').value = cur.accent;
      if (el('thDark')) el('thDark').value = cur.dark;
      if (el('thDarkHex')) el('thDarkHex').value = cur.dark;
      SURFACE_FIELDS.forEach(function (f) {
        var v = cur[f.key] || GUR_SURFACE[f.key];
        if (el(f.inp)) el(f.inp).value = v;
        if (el(f.hex)) el(f.hex).value = v;
      });
      el('thRadius').value = String(cur.radius);
      el('thFont').value = cur.font;
      applyTheme(cur);
    }
    /* ── হেক্স কোড: # ছাড়া/৩-সংখ্যা হলেও চলবে; ভুল হলে হিন্ট + আগের মান ── */
    function normHex(v) {
      v = String(v || '').trim().replace(/\s+/g, '');
      if (v.charAt(0) !== '#') v = '#' + v;
      if (/^#[0-9a-fA-F]{3}$/.test(v)) v = '#' + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3);
      return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null;
    }
    function hideHint(hexId) { var h = el(hexId + 'Hint'); if (h) h.hidden = true; }
    function hexFail(hexId, goodVal) {
      var inp = el(hexId); if (inp) inp.value = goodVal;
      var h = el(hexId + 'Hint');
      if (h) { h.hidden = false; clearTimeout(h._t); h._t = setTimeout(function () { h.hidden = true; }, 4000); }
    }
    /* ── প্রতিটা কালার ফিল্ডের নিচে ট্যাপযোগ্য প্যালেট চিপ — মোবাইলে সিস্টেম পিকার খোলার ঝামেলা ছাড়াই ── */
    var TH_SWATCHES = ['#17A34A', '#0D7A4E', '#0F766E', '#1D4ED8', '#7C3AED', '#E11D63', '#DC2626', '#F58220', '#D97706', '#795548', '#374151', '#111111', '#FFFFFF'];
    function addSwatches(colorId, hexId) {
      var inp = el(colorId); if (!inp) return;
      var row = inp.parentElement; if (!row || !row.parentElement) return;
      var wrap = document.createElement('div');
      wrap.className = 'th-swatches';
      wrap.innerHTML = TH_SWATCHES.map(function (c) { return '<button type="button" class="th-chip" data-hex="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="Color ' + c + '"></button>'; }).join('');
      row.parentElement.insertBefore(wrap, row.nextSibling);
      var hint = document.createElement('p');
      hint.className = 'sm th-hint'; hint.id = hexId + 'Hint'; hint.hidden = true;
      hint.textContent = T('hex_invalid');
      wrap.parentElement.insertBefore(hint, wrap.nextSibling);
      wrap.querySelectorAll('[data-hex]').forEach(function (b) {
        b.addEventListener('click', function () {
          var hex = b.getAttribute('data-hex');
          inp.value = hex;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          var hx = el(hexId); if (hx) hx.value = hex;
          hideHint(hexId);
        });
      });
    }
    if (el('thDark')) el('thDark').addEventListener('input', function () {
      cur.dark = el('thDark').value.toUpperCase(); cur.palette = 'custom'; paint();
    });
    if (el('thDarkHex')) el('thDarkHex').addEventListener('change', function () {
      var n = normHex(el('thDarkHex').value);
      if (n) { hideHint('thDarkHex'); cur.dark = n; cur.palette = 'custom'; paint(); }
      else hexFail('thDarkHex', cur.dark);
    });
    SURFACE_FIELDS.forEach(function (f) {
      if (el(f.inp)) el(f.inp).addEventListener('input', function () {
        cur[f.key] = el(f.inp).value.toUpperCase(); cur.palette = 'custom'; paint();
      });
      if (el(f.hex)) el(f.hex).addEventListener('change', function () {
        var n = normHex(el(f.hex).value);
        if (n) { hideHint(f.hex); cur[f.key] = n; cur.palette = 'custom'; paint(); }
        else hexFail(f.hex, cur[f.key] || GUR_SURFACE[f.key]);
      });
    });
    function customBrand(hex) {
      if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
      cur.brand = hex.toUpperCase();
      cur.dark = shade(cur.brand, -22);
      cur.soft = shade(cur.brand, 94);
      cur.palette = 'custom';
      paint();
    }
    el('thBrand').addEventListener('input', function () { customBrand(el('thBrand').value); });
    el('thBrandHex').addEventListener('change', function () {
      var n = normHex(el('thBrandHex').value);
      if (n) { hideHint('thBrandHex'); customBrand(n); } else hexFail('thBrandHex', cur.brand);
    });
    el('thAccent').addEventListener('input', function () {
      cur.accent = el('thAccent').value.toUpperCase(); cur.palette = cur.palette === 'emerald' ? 'custom' : cur.palette;
      paint();
    });
    el('thAccentHex').addEventListener('change', function () {
      var n = normHex(el('thAccentHex').value);
      if (n) { hideHint('thAccentHex'); cur.accent = n; paint(); } else hexFail('thAccentHex', cur.accent);
    });
    addSwatches('thBrand', 'thBrandHex');
    addSwatches('thAccent', 'thAccentHex');
    addSwatches('thDark', 'thDarkHex');
    SURFACE_FIELDS.forEach(function (f) { addSwatches(f.inp, f.hex); });
    el('thRadius').addEventListener('change', function () { cur.radius = Number(el('thRadius').value); applyTheme(cur); });
    el('thFont').addEventListener('change', function () { cur.font = el('thFont').value; applyTheme(cur); });
    /* ── কাস্টম ফন্ট আপলোড ── */
    function refreshFontState() {
      api('/api/admin/settings').then(function (res) {
        var s = (res.ok && res.data.ok && res.data.settings) || {};
        var frb = el('thFontRemove'); if (frb) frb.hidden = !s.font_name;
        el('thFontState').textContent = s.font_name
          ? '' + T('font_current') + '' + s.font_name + (s.font_size ? ' (' + Math.max(1, Math.round(Number(s.font_size) / 1024)) + ' KB)' : '')
          : T('font_none');
      });
    }
    if (el('thFontFile')) {
      refreshFontState();
      el('thFontFile').addEventListener('change', function () {
        var f = el('thFontFile').files[0];
        if (!f) return;
        var ext = (f.name.split('.').pop() || '').toLowerCase();
        if (['woff2', 'woff', 'ttf'].indexOf(ext) < 0) { setMsg(el('thFontMsg'), T('font_bad_type'), false); return; }
        setMsg(el('thFontMsg'), T('font_uploading'), true);
        var reader = new FileReader();
        reader.onload = function () {
          var b64 = String(reader.result || '').split(',')[1] || '';
          var mime = '';
          apiJson('/api/admin/font', 'POST', { op: 'start', ext: ext, size: f.size }).then(function (r0) {
            if (!r0.ok || !r0.data.ok) { setMsg(el('thFontMsg'), (r0.data && r0.data.message) || T('msg_save_failed'), false); return null; }
            mime = r0.data.mime;
            var chain = Promise.resolve();
            var CH = 45000;
            var total = Math.ceil(b64.length / CH);
            var sendChunk = function (i) {
              return apiJson('/api/admin/font', 'POST', { op: 'chunk', data: b64.slice(i * CH, (i + 1) * CH) }).then(function (rc) {
                if (!rc.ok || !rc.data.ok) throw new Error('chunk');
                setMsg(el('thFontMsg'), T('font_uploading') + '' + Math.round(((i + 1) / total) * 100) + '%', true);
              });
            };
            for (var i = 0; i < total; i++) { (function (idx) { chain = chain.then(function () { return sendChunk(idx); }); })(i); }
            return chain;
          }).then(function (done) {
            if (!done) return;
            return apiJson('/api/admin/font', 'POST', { op: 'finish', name: f.name.replace(/\.[^.]+$/, ''), mime: mime }).then(function (rf) {
              if (rf.ok && rf.data.ok) {
                cur.font = 'custom';
                el('thFont').value = 'custom';
                applyTheme(cur);
                setMsg(el('thFontMsg'), T('font_uploaded'), true);
                refreshFontState();
              } else {
                setMsg(el('thFontMsg'), (rf.data && rf.data.message) || T('msg_save_failed'), false);
              }
            });
          }).catch(function () { setMsg(el('thFontMsg'), T('msg_save_failed'), false); });
        };
        reader.readAsDataURL(f);
      });
      el('thFontRemove').addEventListener('click', function () {
        api('/api/admin/font', { method: 'DELETE' }).then(function (res) {
          if (res.ok && res.data.ok) {
            if (cur.font === 'custom') { cur.font = 'modern'; paint(); }
            setMsg(el('thFontMsg'), T('font_removed'), true);
            refreshFontState();
          } else setMsg(el('thFontMsg'), T('msg_save_failed'), false);
        });
      });
    }
    api('/api/admin/settings').then(function (res) {
      if (res.ok && res.data.ok && res.data.settings.theme) {
        try { cur = Object.assign(cur, JSON.parse(res.data.settings.theme)); } catch (e) {}
        paint();
      }
    });
    el('thSave').addEventListener('click', function () {
      apiJson('/api/admin/settings', 'POST', { theme: JSON.stringify(cur) }).then(function (res) {
        // এই ব্রাউজারের থিম-ক্যাশও সাথে সাথে আপডেট — স্টোরফ্রন্টে পুরনো থিমের ঝলক ঠেকাতে
        if (res.ok && res.data.ok) { try { localStorage.setItem('cs-theme', JSON.stringify(cur)); } catch (e) {} }
        setMsg(el('thMsg'), res.ok && res.data.ok ? T('msg_theme_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
    paint();
  }

  /* ── সেটিংস ── */
  function initSettings() {
    var MAP = {
      setShopName: 'shop_name', setTagline: 'shop_tagline', setAbout: 'about_text', setHours: 'hours', setWhatsapp: 'whatsapp', setMessenger: 'messenger', setPhone: 'phone_display',
      setEmail: 'email', setAddress: 'address', setBkash: 'bkash_no', setNagad: 'nagad_no',
      setDin: 'delivery_inside', setDout: 'delivery_outside',
      setFb: 'facebook_url', setIg: 'instagram_url', setYt: 'youtube_url',
      setFooterQuick: 'footer_quick_title', setFooterImp: 'footer_imp_title',
    };
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      Object.keys(MAP).forEach(function (id) { if (el(id)) el(id).value = s[MAP[id]] || ''; });
    });
    function saveSettings(msgEl) {
      var payload = {};
      Object.keys(MAP).forEach(function (id) { if (el(id)) payload[MAP[id]] = el(id).value; });
      apiJson('/api/admin/settings', 'POST', payload).then(function (res) {
        setMsg(msgEl || el('setMsg'), res.ok && res.data.ok ? T('msg_settings_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    }
    /* ── ব্র্যান্ড লোগো আপলোড ── */
    function refreshLogoState() {
      api('/api/admin/settings').then(function (res) {
        var s = (res.ok && res.data.ok && res.data.settings) || {};
        var has = !!s.logo_mime;
        if (el('logoPreviewWrap')) el('logoPreviewWrap').hidden = !has;
        if (has && el('logoPreview')) el('logoPreview').src = '/api/logo?t=' + Date.now();
        if (el('logoState')) el('logoState').textContent = has
          ? T('logo_current') + '' + (s.logo_name || 'logo') + (s.logo_size ? ' (' + Math.max(1, Math.round(Number(s.logo_size) / 1024)) + ' KB)' : '')
          : T('logo_none');
      });
    }
    if (el('logoUpload')) {
      refreshLogoState();
      el('logoUpload').addEventListener('click', function () {
        var f = el('logoFile').files && el('logoFile').files[0];
        if (!f) { setMsg(el('logoMsg'), T('logo_pick_first'), false); return; }
        var ext = (f.name.split('.').pop() || '').toLowerCase();
        if (['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif'].indexOf(ext) < 0) { setMsg(el('logoMsg'), T('logo_bad_type'), false); return; }
        setMsg(el('logoMsg'), T('logo_uploading'), true);
        var reader = new FileReader();
        reader.onload = function () {
          var b64 = String(reader.result || '').split(',')[1] || '';
          var mime = '';
          apiJson('/api/admin/logo', 'POST', { op: 'start', ext: ext, size: f.size }).then(function (r0) {
            if (!r0.ok || !r0.data.ok) { setMsg(el('logoMsg'), (r0.data && r0.data.message) || T('msg_save_failed'), false); return null; }
            mime = r0.data.mime;
            var chain = Promise.resolve();
            var CH = 45000;
            var total = Math.ceil(b64.length / CH);
            var sendChunk = function (i) {
              return apiJson('/api/admin/logo', 'POST', { op: 'chunk', data: b64.slice(i * CH, (i + 1) * CH) }).then(function (rc) {
                if (!rc.ok || !rc.data.ok) throw new Error('chunk');
                setMsg(el('logoMsg'), T('logo_uploading') + '' + Math.round(((i + 1) / total) * 100) + '%', true);
              });
            };
            for (var i = 0; i < total; i++) { (function (idx) { chain = chain.then(function () { return sendChunk(idx); }); })(i); }
            return chain;
          }).then(function (done) {
            if (!done) return;
            return apiJson('/api/admin/logo', 'POST', { op: 'finish', name: f.name.replace(/\.[^.]+$/, ''), mime: mime }).then(function (rf) {
              if (rf.ok && rf.data.ok) { setMsg(el('logoMsg'), T('logo_uploaded'), true); refreshLogoState(); }
              else setMsg(el('logoMsg'), (rf.data && rf.data.message) || T('msg_save_failed'), false);
            });
          }).catch(function () { setMsg(el('logoMsg'), T('msg_save_failed'), false); });
        };
        reader.readAsDataURL(f);
      });
      el('logoRemove').addEventListener('click', function () {
        api('/api/admin/logo', { method: 'DELETE' }).then(function (res) {
          if (res.ok && res.data.ok) { setMsg(el('logoMsg'), T('logo_removed'), true); refreshLogoState(); }
          else setMsg(el('logoMsg'), T('msg_save_failed'), false);
        });
      });
    }
    function refreshFaviconState() {
      api('/api/admin/settings').then(function (res) {
        var s = (res.ok && res.data.ok && res.data.settings) || {};
        var has = !!s.favicon_mime;
        if (el('faviconPreviewWrap')) el('faviconPreviewWrap').hidden = !has;
        if (has) {
          if (el('faviconPreview32')) el('faviconPreview32').src = '/api/favicon?t=' + Date.now();
          if (el('faviconPreview64')) el('faviconPreview64').src = '/api/favicon?t=' + Date.now();
        }
        if (el('faviconState')) el('faviconState').textContent = has
          ? 'Current favicon: ' + (s.favicon_name || 'favicon') + (s.favicon_size ? ' (' + Math.max(1, Math.round(Number(s.favicon_size) / 1024)) + ' KB)' : '')
          : 'No custom favicon yet — the default green bag icon is shown.';
      });
    }
    if (el('faviconUpload')) {
      refreshFaviconState();
      el('faviconUpload').addEventListener('click', function () {
        var f = el('faviconFile').files && el('faviconFile').files[0];
        if (!f) { setMsg(el('faviconMsg'), 'Please choose a favicon file first.', false); return; }
        var ext = (f.name.split('.').pop() || '').toLowerCase();
        if (['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif', 'ico'].indexOf(ext) < 0) { setMsg(el('faviconMsg'), 'Only SVG, PNG, JPG, WebP, GIF or ICO files are allowed.', false); return; }
        setMsg(el('faviconMsg'), 'Uploading… ', true);
        var reader = new FileReader();
        reader.onload = function () {
          var b64 = String(reader.result || '').split(',')[1] || '';
          var mime = '';
          apiJson('/api/admin/favicon', 'POST', { op: 'start', ext: ext, size: f.size }).then(function (r0) {
            if (!r0.ok || !r0.data.ok) { setMsg(el('faviconMsg'), (r0.data && r0.data.message) || T('msg_save_failed'), false); return null; }
            mime = r0.data.mime;
            var chain = Promise.resolve();
            var CH = 45000;
            var total = Math.ceil(b64.length / CH);
            var sendChunk = function (i) {
              return apiJson('/api/admin/favicon', 'POST', { op: 'chunk', data: b64.slice(i * CH, (i + 1) * CH) }).then(function (rc) {
                if (!rc.ok || !rc.data.ok) throw new Error('chunk');
                setMsg(el('faviconMsg'), 'Uploading… ' + Math.round(((i + 1) / total) * 100) + '%', true);
              });
            };
            for (var i = 0; i < total; i++) { (function (idx) { chain = chain.then(function () { return sendChunk(idx); }); })(i); }
            return chain;
          }).then(function (done) {
            if (!done) return;
            return apiJson('/api/admin/favicon', 'POST', { op: 'finish', name: f.name.replace(/\.[^.]+$/, ''), mime: mime }).then(function (rf) {
              if (rf.ok && rf.data.ok) { setMsg(el('faviconMsg'), 'Favicon uploaded ✓ — it may take a short while for the browser tab icon to refresh.', true); refreshFaviconState(); }
              else setMsg(el('faviconMsg'), (rf.data && rf.data.message) || T('msg_save_failed'), false);
            });
          }).catch(function () { setMsg(el('faviconMsg'), T('msg_save_failed'), false); });
        };
        reader.readAsDataURL(f);
      });
      el('faviconRemove').addEventListener('click', function () {
        api('/api/admin/favicon', { method: 'DELETE' }).then(function (res) {
          if (res.ok && res.data.ok) { setMsg(el('faviconMsg'), 'Favicon removed — the default icon is shown again.', true); refreshFaviconState(); }
          else setMsg(el('faviconMsg'), T('msg_save_failed'), false);
        });
      });
    }
    el('setSave').addEventListener('click', function () { saveSettings(el('setMsg')); });
  }

  /* ── পেমেন্ট পেজ ── */
  function settingsPage(MAP, saves) {
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      Object.keys(MAP).forEach(function (id) { if (el(id)) el(id).value = s[MAP[id]] || ''; });
      if (el('setDefCourier') && !s.default_courier) el('setDefCourier').value = 'pathao';
      if (typeof syncCourierBoxes === 'function') syncCourierBoxes();
    });
    saves.forEach(function (sv) {
      var btn = el(sv.btn);
      if (!btn) return;
      btn.addEventListener('click', function () {
        var payload = {};
        sv.ids.forEach(function (id) { if (el(id)) payload[MAP[id]] = el(id).value; });
        apiJson('/api/admin/settings', 'POST', payload).then(function (res) {
          setMsg(el(sv.msg), res.ok && res.data.ok ? T('msg_settings_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
        });
      });
    });
  }
  /* ── Marketing & SEO ── */
  function initMarketing() {
    var tabs = document.querySelectorAll('[data-mktab]');
    function showMk(name) {
      tabs.forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-mktab') === name); });
      el('mkPaneTracking').hidden = name !== 'tracking';
      el('mkPaneSeo').hidden = name !== 'seo';
      el('mkPaneVerify').hidden = name !== 'verify';
      try { sessionStorage.setItem('mk_tab', name); } catch (e) {}
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { showMk(t.getAttribute('data-mktab')); }); });
    try { showMk(sessionStorage.getItem('mk_tab') || 'tracking'); } catch (e) { showMk('tracking'); }

    bindImageUpload('mkOgImageFile', 'mkOgImage', 'mkOgImagePrev', 'mkOgImageState');

    var mkFeedUrlEl = el('mkFeedUrl');
    if (mkFeedUrlEl) mkFeedUrlEl.value = location.origin + '/api/feed/meta';
    var mkFeedCopyBtn = el('mkFeedCopy');
    if (mkFeedCopyBtn && mkFeedUrlEl) mkFeedCopyBtn.addEventListener('click', function () {
      function done() { mkFeedCopyBtn.textContent = 'Copied ✓'; setTimeout(function () { mkFeedCopyBtn.textContent = 'Copy'; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(mkFeedUrlEl.value).then(done, done);
      else { mkFeedUrlEl.select(); try { document.execCommand('copy'); } catch (e) {} done(); }
    });
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      el('mkMetaOn').checked = s.trk_meta_pixel_on === '1';
      el('mkMetaId').value = s.trk_meta_pixel_id || '';
      el('mkCapiOn').checked = s.trk_meta_capi_on === '1';
      el('mkMetaToken').value = s.trk_meta_token || '';
      el('mkMetaTest').value = s.trk_meta_test_code || '';
      el('mkGtmOn').checked = s.trk_gtm_on === '1';
      el('mkGtmId').value = s.trk_gtm_id || '';
      el('mkGa4On').checked = s.trk_ga4_on === '1';
      el('mkGa4Id').value = s.trk_ga4_id || '';
      el('mkTtOn').checked = s.trk_tiktok_on === '1';
      el('mkTtId').value = s.trk_tiktok_id || '';
      el('mkCustomHead').value = s.trk_custom_head || '';
      el('mkCustomBody').value = s.trk_custom_body_end || '';
      el('mkSeoHomeTitle').value = s.seo_home_title || '';
      el('mkSeoDesc').value = s.seo_description || '';
      el('mkOgImage').value = s.seo_og_image || '';
      el('mkGscCode').value = s.seo_gsc_code || '';
      refreshImgPreviews();
    });

    el('mkSave').addEventListener('click', function () {
      var payload = {
        trk_meta_pixel_on: el('mkMetaOn').checked ? '1' : '0',
        trk_meta_pixel_id: el('mkMetaId').value.trim(),
        trk_meta_capi_on: el('mkCapiOn').checked ? '1' : '0',
        trk_meta_token: el('mkMetaToken').value.trim(),
        trk_meta_test_code: el('mkMetaTest').value.trim(),
        trk_gtm_on: el('mkGtmOn').checked ? '1' : '0',
        trk_gtm_id: el('mkGtmId').value.trim(),
        trk_ga4_on: el('mkGa4On').checked ? '1' : '0',
        trk_ga4_id: el('mkGa4Id').value.trim(),
        trk_tiktok_on: el('mkTtOn').checked ? '1' : '0',
        trk_tiktok_id: el('mkTtId').value.trim(),
        trk_custom_head: el('mkCustomHead').value,
        trk_custom_body_end: el('mkCustomBody').value,
        seo_home_title: el('mkSeoHomeTitle').value.trim(),
        seo_description: el('mkSeoDesc').value.trim(),
        seo_og_image: el('mkOgImage').value,
        seo_gsc_code: el('mkGscCode').value.trim(),
      };
      if (payload.trk_meta_pixel_on === '1' && !payload.trk_meta_pixel_id) { setMsg(el('mkMsg'), 'Enter the Pixel ID first, or switch the pixel off.', false); return; }
      if (payload.trk_meta_capi_on === '1' && (!payload.trk_meta_pixel_id || !payload.trk_meta_token)) { setMsg(el('mkMsg'), 'Server-side tracking needs the Pixel ID and the access token.', false); return; }
      if (payload.trk_gtm_on === '1' && !payload.trk_gtm_id) { setMsg(el('mkMsg'), 'Enter the GTM container ID, or switch GTM off.', false); return; }
      if (payload.trk_ga4_on === '1' && !payload.trk_ga4_id) { setMsg(el('mkMsg'), 'Enter the GA4 Measurement ID, or switch GA4 off.', false); return; }
      if (payload.trk_tiktok_on === '1' && !payload.trk_tiktok_id) { setMsg(el('mkMsg'), 'Enter the TikTok Pixel ID, or switch the TikTok pixel off.', false); return; }
      apiJson('/api/admin/settings', 'POST', payload).then(function (res) {
        setMsg(el('mkMsg'), res.ok && res.data.ok ? 'Saved — your tracking and SEO settings are live.' : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
  }

  function initPayments() {
    settingsPage(
      { setBkash: 'bkash_no', setNagad: 'nagad_no' },
      [{ btn: 'paySave', msg: 'payMsg', ids: ['setBkash', 'setNagad'] }]
    );
    api('/api/admin/settings').then(function (res) {
      if (!res.ok || !res.data.ok) return;
      var s = res.data.settings || {};
      el('payCodTgl').checked = s.pay_cod !== '0';
      el('payBkashTgl').checked = s.pay_bkash !== '0';
      el('payNagadTgl').checked = s.pay_nagad !== '0';
    });
    el('paySave3').addEventListener('click', function () {
      var payload = {
        pay_cod: el('payCodTgl').checked ? '1' : '0',
        pay_bkash: el('payBkashTgl').checked ? '1' : '0',
        pay_nagad: el('payNagadTgl').checked ? '1' : '0',
      };
      if (payload.pay_cod === '0' && payload.pay_bkash === '0' && payload.pay_nagad === '0') {
        setMsg(el('payMsg3'), 'At least one payment method must stay on.', false);
        return;
      }
      apiJson('/api/admin/settings', 'POST', payload).then(function (res) {
        setMsg(el('payMsg3'), res.ok && res.data.ok ? T('msg_saved') : ((res.data && res.data.message) || T('msg_save_failed')), !!(res.ok && res.data.ok));
      });
    });
  }

  /* ── কুপন (মাল্টি) ── */
  function initCoupons() {
    function load() {
      api('/api/admin/coupons').then(function (res) {
        var box = el('cpList');
        if (!res.ok || !res.data.ok) { box.innerHTML = '<p class="mut">Could not load coupons.</p>'; return; }
        var list = res.data.coupons || [];
        if (!list.length) { box.innerHTML = '<p class="mut">No coupons yet — create your first one below.</p>'; return; }
        box.innerHTML = list.map(function (c) {
          var label = c.type === 'fixed' ? taka(c.value) + ' off' : c.value + '% off';
          var exp = c.expiresOn ? ' · expires ' + esc(c.expiresOn) : '';
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px">' +
            '<span><b class="mono">' + esc(c.code) + '</b> <span class="sm mut">' + label + exp + '</span></span>' +
            '<span style="display:flex;gap:6px"><button class="btn ghost sm" data-cptgl="' + c.id + '" data-on="' + (c.active ? '1' : '0') + '">' + (c.active ? 'On' : 'Off') + '</button>' +
            '<button class="btn ghost sm" data-cpdel="' + c.id + '">Delete</button></span></div>';
        }).join('');
        box.querySelectorAll('[data-cpdel]').forEach(function (b) { b.addEventListener('click', function () { apiJson('/api/admin/coupons', 'POST', { op: 'delete', id: Number(b.getAttribute('data-cpdel')) }).then(load); }); });
        box.querySelectorAll('[data-cptgl]').forEach(function (b) { b.addEventListener('click', function () { apiJson('/api/admin/coupons', 'POST', { op: 'toggle', id: Number(b.getAttribute('data-cptgl')), active: b.getAttribute('data-on') !== '1' }).then(load); }); });
      });
    }
    load();
    el('cpAdd').addEventListener('click', function () {
      var payload = { op: 'create', code: el('cpCode').value, type: el('cpType').value, value: Number(el('cpValue').value), expiresOn: el('cpExpires').value };
      apiJson('/api/admin/coupons', 'POST', payload).then(function (res) {
        setMsg(el('cpMsg'), res.ok && res.data.ok ? 'Coupon created ✓' : ((res.data && res.data.message) || 'Could not create the coupon.'), !!(res.ok && res.data.ok));
        if (res.ok && res.data.ok) { el('cpCode').value = ''; el('cpValue').value = ''; el('cpExpires').value = ''; load(); }
      });
    });
  }

  /* ── ইনভেন্টরি ── */
  function initInventory() {
    var ALL = [];
    function render() {
      var q = (el('invSearch').value || '').toLowerCase();
      var rows = ALL.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; });
      el('invCount').textContent = rows.length + ' products';
      el('invBody').innerHTML = rows.map(function (p) {
        var low = Number(p.stock) <= 5;
        return '<tr' + (low ? ' style="background:#FFF7E6"' : '') + '><td><b>' + esc(p.name) + '</b></td><td>' + taka(p.price) + (p.unitLabel ? ' /' + esc(p.unitLabel) : '') + '</td>' +
          '<td><input class="inp" type="number" min="0" value="' + Number(p.stock) + '" data-invstock="' + esc(p.id) + '" style="width:100px">' + (low ? ' <span class="sm" style="color:#B45309;font-weight:700">Low</span>' : '') + '</td>' +
          '<td><button class="btn ghost sm" data-invsave="' + esc(p.id) + '">Save</button> <button class="btn ghost sm" data-invedit="' + esc(p.id) + '">Edit</button></td></tr>';
      }).join('') || '<tr><td colspan="4" class="mut">No products found.</td></tr>';
      el('invBody').querySelectorAll('[data-invsave]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-invsave');
          var p = ALL.find(function (x) { return x.id === id; });
          var input = el('invBody').querySelector('[data-invstock="' + id + '"]');
          var payload = { name: p.name, categoryId: p.categoryId, price: p.price, oldPrice: p.oldPrice, description: p.description, images: p.images, sizes: p.sizes, colors: p.colors, variants: p.variants || [], stock: Math.max(0, Math.floor(Number(input.value) || 0)), order: p.order, featured: p.featured, active: p.active };
          apiJson('/api/admin/products/' + encodeURIComponent(id), 'PUT', payload).then(function (res) {
            setMsg(el('invMsg'), res.ok && res.data.ok ? 'Stock saved ✓' : ((res.data && res.data.message) || 'Save failed.'), !!(res.ok && res.data.ok));
            if (res.ok && res.data.ok) { p.stock = payload.stock; render(); }
          });
        });
      });
      el('invBody').querySelectorAll('[data-invedit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = ALL.find(function (x) { return x.id === b.getAttribute('data-invedit'); });
          if (p && window.__pfFillForm) window.__pfFillForm(p);
        });
      });
    }
    el('invSearch').addEventListener('input', render);
    api('/api/admin/products').then(function (res) {
      ALL = (res.data && res.data.products) || [];
      render();
    });
  }

  /* ── কুরিয়ার ফর্ম টগল: শুধু সিলেক্ট করা কুরিয়ারের তথ্যের ফর্মটাই দেখায় ── */
  function syncCourierBoxes() {
    var sel = el('setDefCourier');
    var pb = el('courierPathaoBox');
    var sb = el('courierSfBox');
    if (!sel || !pb || !sb) return;
    var v = sel.value || 'pathao';
    pb.hidden = v !== 'pathao';
    sb.hidden = v !== 'steadfast';
  }
  function initDelivery() {
    settingsPage(
      {
        setDin: 'delivery_inside', setDout: 'delivery_outside',
        setPathaoClientId: 'pathao_client_id', setPathaoClientSecret: 'pathao_client_secret',
        setPathaoUser: 'pathao_username', setPathaoPass: 'pathao_password', setPathaoStore: 'pathao_store_id',
        setSfApiKey: 'steadfast_api_key', setSfSecret: 'steadfast_secret_key', setDefCourier: 'default_courier',
      
      },
      [
        { btn: 'delSave', msg: 'delMsg', ids: ['setDin', 'setDout'] },
        { btn: 'delSave2', msg: 'delMsg2', ids: ['setPathaoClientId', 'setPathaoClientSecret', 'setPathaoUser', 'setPathaoPass', 'setPathaoStore', 'setSfApiKey', 'setSfSecret', 'setDefCourier'] },
      ]
    );
    if (el('setDefCourier')) el('setDefCourier').addEventListener('change', syncCourierBoxes);
    syncCourierBoxes();
    [['testPathao', 'pathao', 'testPathaoMsg'], ['testSteadfast', 'steadfast', 'testSteadfastMsg']].forEach(function (cfg) {
      var btn = el(cfg[0]);
      if (!btn) return;
      btn.addEventListener('click', function () {
        var msg = el(cfg[2]);
        msg.style.color = '#5C6B62'; msg.textContent = 'Testing… (save your credentials first if you changed them)';
        apiJson('/api/admin/courier-test', 'POST', { provider: cfg[1] }).then(function (res) {
          var okk = res.ok && res.data.ok;
          msg.style.color = okk ? '#2E7D32' : '#B03A3A';
          msg.textContent = (res.data && res.data.message) || (okk ? 'Connection successful.' : 'Test failed.');
        }).catch(function () { msg.style.color = '#B03A3A'; msg.textContent = 'Test failed — could not reach the server.'; });
      });
    });
  }

  /* ── অফার — প্রোডাক্ট বেছে পার্সেন্ট/ফ্ল্যাট ছাড় ── */
  function initOffers() {
    var ALL = [];
    var SEL = {};
    var OPEN = null;
    function offGroup(p) { return p.onOffer ? 0 : (p.offerOff ? 1 : 2); }
    function visible() {
      var q = (el('offSearch').value || '').toLowerCase();
      return ALL.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; })
        .map(function (p, i) { return { p: p, i: i }; })
        .sort(function (a, b) { return (offGroup(a.p) - offGroup(b.p)) || (a.i - b.i); })
        .map(function (x) { return x.p; });
    }
    function discText(p) {
      if (p.offType === 'flat' && p.offValue) return '−' + taka(p.offValue);
      return '−' + bn(p.offPct) + '%';
    }
    function selCount() {
      var n = 0;
      Object.keys(SEL).forEach(function (k) { if (SEL[k]) n++; });
      return n;
    }
    function render() {
      var rows = visible();
      el('offCount').textContent = ALL.length + ' products';
      el('offEmpty').hidden = rows.length > 0;
      var sc = el('offSelCount');
      if (sc) sc.textContent = selCount() ? '(' + selCount() + ' selected)' : '';
      var allBox = el('offAll');
      if (allBox) allBox.checked = rows.length > 0 && rows.every(function (p) { return SEL[p.id]; });
      el('offList').innerHTML = rows.map(function (p) {
        var priceHtml;
        if (p.onOffer) {
          priceHtml = '<s class="mut">' + taka(p.backupPrice) + '</s> <b>' + taka(p.price) + '</b>';
        } else if (p.oldPrice && p.oldPrice > p.price) {
          priceHtml = '<s class="mut">' + taka(p.oldPrice) + '</s> <b>' + taka(p.price) + '</b>';
        } else {
          priceHtml = '<b>' + taka(p.price) + '</b>';
        }
        var badge = '';
        if (p.onOffer) badge = ' <span class="offtag">' + esc(T('off_on_offer')) + ' ' + discText(p) + '</span>';
        else if (p.offerOff) badge = ' <span class="offtag off">' + esc(T('off_paused')) + '</span>';
        var img = p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : '<span class="offnoimg">🖼</span>';
        var hasOffer = p.onOffer || p.offerOff;
        var html = '<div class="offrow' + (hasOffer ? ' hasoffer' : '') + '" data-offrow="' + esc(p.id) + '">' +
          '<input type="checkbox" data-offsel="' + esc(p.id) + '"' + (SEL[p.id] ? ' checked' : '') + '>' +
          img +
          '<span style="flex:1;min-width:0"><b>' + esc(p.name) + '</b>' + (p.active ? '' : ' <span class="mut sm">(inactive)</span>') +
          '<div class="sm">' + priceHtml + badge + '</div></span>' +
          '<span class="sm mut" style="white-space:nowrap">' + esc(T('stock_label')) + bn(p.stock) + '</span></div>';
        if (hasOffer && OPEN === p.id) {
          var toggleBtn = p.onOffer
            ? '<button class="btn sm" type="button" data-offact="pause" data-offid="' + esc(p.id) + '">' + esc(T('off_btn_pause')) + '</button>'
            : '<button class="btn sm" type="button" data-offact="resume" data-offid="' + esc(p.id) + '">' + esc(T('off_btn_resume')) + '</button>';
          html += '<div class="offpanel"><span class="sm"><b>' + discText(p) + '</b> • <s>' + taka(p.backupPrice) + '</s> → <b>' + taka(p.offerPrice) + '</b></span>' +
            '<span style="display:flex;gap:8px;flex-wrap:wrap">' + toggleBtn +
            '<button class="btn ghost sm" type="button" data-offact="remove" data-offid="' + esc(p.id) + '">' + esc(T('off_btn_remove')) + '</button></span></div>';
        }
        return html;
      }).join('');
      el('offList').querySelectorAll('[data-offsel]').forEach(function (cb) {
        cb.addEventListener('change', function () {
          SEL[cb.getAttribute('data-offsel')] = cb.checked;
          render();
        });
      });
      el('offList').querySelectorAll('[data-offrow]').forEach(function (row) {
        row.addEventListener('click', function (e) {
          if (e.target.closest('input,button,a')) return;
          var id = row.getAttribute('data-offrow');
          var prod = null;
          ALL.forEach(function (x) { if (x.id === id) prod = x; });
          if (prod && (prod.onOffer || prod.offerOff)) OPEN = OPEN === id ? null : id;
          else OPEN = null;
          render();
        });
      });
      el('offList').querySelectorAll('[data-offact]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-offact');
          var id = btn.getAttribute('data-offid');
          apiJson('/api/admin/offers', 'POST', { op: act, ids: [id] }).then(function (res) {
            if (!res.ok || !res.data.ok) { setMsg(el('offMsg'), (res.data && res.data.message) || T('msg_save_failed'), false); return; }
            if (act === 'pause') setMsg(el('offMsg'), T('off_paused_msg'), true);
            else if (act === 'resume') setMsg(el('offMsg'), T('off_resumed_msg'), true);
            else { setMsg(el('offMsg'), T('off_removed') + ' (1)', true); OPEN = null; }
            load();
          });
        });
      });
    }
    function load() {
      api('/api/admin/offers').then(function (res) {
        ALL = (res.data && res.data.products) || [];
        render();
      });
    }
    el('offSearch').addEventListener('input', render);
    el('offAll').addEventListener('change', function () {
      var on = el('offAll').checked;
      visible().forEach(function (p) { SEL[p.id] = on; });
      render();
    });
    el('offApply').addEventListener('click', function () {
      var ids = Object.keys(SEL).filter(function (k) { return SEL[k]; });
      if (!ids.length) { setMsg(el('offMsg'), T('off_select_first'), false); return; }
      var type = el('offType').value;
      var amount = Math.floor(Number(el('offAmount').value) || 0);
      if (type === 'percent' && (amount < 1 || amount > 99)) { setMsg(el('offMsg'), T('off_bad_percent'), false); return; }
      if (type === 'flat' && amount < 1) { setMsg(el('offMsg'), T('off_bad_flat'), false); return; }
      apiJson('/api/admin/offers', 'POST', { op: 'apply', ids: ids, type: type, amount: amount }).then(function (res) {
        if (!res.ok || !res.data.ok) { setMsg(el('offMsg'), (res.data && res.data.message) || T('msg_save_failed'), false); return; }
        var msg = T('off_applied') + ' (' + (res.data.applied || []).length + ')';
        var skipped = res.data.skipped || [];
        if (skipped.length) {
          msg += ' • ' + T('off_skipped') + ': ' + skipped.map(function (s) { return s.name; }).join(', ');
        }
        setMsg(el('offMsg'), msg, true);
        SEL = {};
        load();
      });
    });
    el('offRemove').addEventListener('click', function () {
      var ids = Object.keys(SEL).filter(function (k) { return SEL[k]; });
      if (!ids.length) { setMsg(el('offMsg'), T('off_select_first'), false); return; }
      apiJson('/api/admin/offers', 'POST', { op: 'remove', ids: ids }).then(function (res) {
        if (!res.ok || !res.data.ok) { setMsg(el('offMsg'), (res.data && res.data.message) || T('msg_save_failed'), false); return; }
        setMsg(el('offMsg'), T('off_removed') + ' (' + (res.data.removed || []).length + ')', true);
        SEL = {};
        load();
      });
    });
    load();
  }

  /* ── লাইসেন্স ── */
  function initLicense() {
    api('/api/admin/license').then(function (res) {
      var box = el('licInfo');
      if (!res.ok || !res.data.ok) { box.innerHTML = '<p class="mut">' + esc(T('lic_load_failed')) + '</p>'; return; }
      var l = res.data.license;
      el('licState').textContent = l.valid ? T('lic_active') : T('lic_invalid');
      function row(k, v) { return '<div style="display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid var(--line);padding-bottom:10px"><span class="mut">' + k + '</span><b style="text-align:right">' + v + '</b></div>'; }
      box.innerHTML =
        row(esc(T('lic_key')), '<span class="mono">' + esc(l.key || '—') + '</span>') +
        row(esc(T('lic_domain')), esc(l.domain || '—')) +
        row('Current domain', esc(l.currentDomain || '—') + (l.domainMatch ? ' <span class="gtxt">✓ Matched</span>' : ' <span style="color:#B03A3A">✗ Different from licensed domain</span>')) +
        row(esc(T('lic_buyer')), esc(l.buyer || '—')) +
        row(esc(T('lic_date')), l.activatedAt ? fmtDate(l.activatedAt) : '—') +
        row(esc(T('lic_receipt')), l.valid ? '<span class="gtxt">' + esc(T('lic_match')) + '</span>' : '<span style="color:#B03A3A">' + esc(T('lic_nomatch')) + '</span>');
    });
  }
  /* ── ডাটা Export / Import (ব্যাকআপ/রিস্টোর) ── */
  function initDataIO() {
    document.querySelectorAll('[data-dio]').forEach(function (box) {
      var type = box.getAttribute('data-dio');
      var from = box.querySelector('.dio-from');
      var to = box.querySelector('.dio-to');
      var msg = box.querySelector('.dio-msg');
      box.querySelector('.dio-export').addEventListener('click', function () {
        var q = '?type=' + encodeURIComponent(type);
        if (from && from.value) q += '&from=' + encodeURIComponent(from.value);
        if (to && to.value) q += '&to=' + encodeURIComponent(to.value);
        window.location.href = '/api/admin/export' + q;
      });
      box.querySelector('.dio-import').addEventListener('click', function () {
        var f = box.querySelector('.dio-file').files[0];
        if (!f) { setMsg(msg, 'Choose a CSV file first.', false); return; }
        setMsg(msg, 'Reading file…', true);
        var reader = new FileReader();
        reader.onload = function () {
          setMsg(msg, 'Importing…', true);
          apiJson('/api/admin/import', 'POST', { type: type, csv: String(reader.result || '') }).then(function (res) {
            if (!res.ok || !res.data.ok) { setMsg(msg, (res.data && res.data.message) || 'Import failed.', false); return; }
            var d = res.data;
            var text = 'Import done: ' + d.added + ' added, ' + d.skipped + ' skipped (already exists), ' + d.failed + ' failed.';
            if (d.errors && d.errors.length) text += ' ' + d.errors.slice(0, 3).join(' ');
            setMsg(msg, text, d.failed === 0);
            if (d.added > 0) setTimeout(function () { location.reload(); }, 1800);
          }).catch(function () { setMsg(msg, 'Import failed.', false); });
        };
        reader.onerror = function () { setMsg(msg, 'Could not read the file.', false); };
        reader.readAsText(f);
      });
    });
  }
})();
