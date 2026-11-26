// _middleware — সব HTML পেজে server-side ইনজেকশন:
// Meta Pixel / GTM / GA4 / TikTok বেস কোড, Google Search Console ভেরিফিকেশন,
// কাস্টম head/body কোড, OG ট্যাগ, canonical, JSON-LD schema, আর PDP/ক্যাটাগরি/হোমের SEO টাইটল-বর্ণনা।
// সবকিছুই Admin → Marketing & SEO পেজের সেটিংস থেকে নিয়ন্ত্রিত; ID খালি থাকলে কিছুই ইনজেক্ট হয় না।
import { getSettings } from './lib/settings';
import type { Env } from './lib/types';

let cache: { at: number; s: Record<string, string> } | null = null;
async function settings(env: Env): Promise<Record<string, string>> {
  if (cache && Date.now() - cache.at < 30000) return cache.s;
  const s = await getSettings(env);
  cache = { at: Date.now(), s };
  return s;
}

const idOk = (v: string) => /^[A-Za-z0-9_-]{3,80}$/.test(v);
const escAttr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escJson = (v: unknown) => JSON.stringify(v).replace(/<\//g, '<\\/');

export const onRequest: PagesFunction<Env> = async (ctx) => {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : url.pathname;

  const res = await next();
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/html') || path.startsWith('/admin') || path.startsWith('/api/')) return res;

  let s: Record<string, string>;
  try {
    s = await settings(env);
  } catch {
    return res;
  }

  const origin = url.origin;
  const shopName = s.shop_name || 'My Shop';
  const on = (k: string) => s[k] === '1';
  const pixelId = on('trk_meta_pixel_on') && idOk(String(s.trk_meta_pixel_id || '').trim()) ? String(s.trk_meta_pixel_id).trim() : '';
  const gtmId = on('trk_gtm_on') && idOk(String(s.trk_gtm_id || '').trim()) ? String(s.trk_gtm_id).trim() : '';
  const ga4Id = on('trk_ga4_on') && idOk(String(s.trk_ga4_id || '').trim()) ? String(s.trk_ga4_id).trim() : '';
  const ttId = on('trk_tiktok_on') && idOk(String(s.trk_tiktok_id || '').trim()) ? String(s.trk_tiktok_id).trim() : '';

  // ── পেজ-ভিত্তিক SEO ডেটা ──
  let pageTitle = '';
  let pageDesc = '';
  let ogType = 'website';
  let ogImage = String(s.seo_og_image || '').trim();
  let jsonLd = '';
  const canonical = origin + path + (path === '/product' && url.searchParams.get('id') ? '?id=' + encodeURIComponent(url.searchParams.get('id')!) : '');

  try {
    if (path === '/' || path === '') {
      pageTitle = String(s.seo_home_title || '').trim();
      pageDesc = String(s.seo_description || '').trim();
      jsonLd = '<script type="application/ld+json">' + escJson({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'Organization', name: shopName, url: origin + '/' },
          { '@type': 'WebSite', name: shopName, url: origin + '/' },
        ],
      }) + '</script>';
    } else if (path === '/product') {
      const pid = url.searchParams.get('id') || '';
      if (pid) {
        const p = await env.DB.prepare('SELECT id, name, description, price, old_price, images, stock, seo_title, seo_desc FROM products WHERE id = ? AND active = 1').bind(pid).first<Record<string, unknown>>();
        if (p) {
          pageTitle = String(p.seo_title || '') || `${p.name} — ${shopName}`;
          pageDesc = String(p.seo_desc || '') || String(p.description || '').slice(0, 160);
          ogType = 'product';
          let imgs: string[] = [];
          try { imgs = JSON.parse(String(p.images || '[]')); } catch { imgs = []; }
          if (imgs[0]) ogImage = String(imgs[0]).startsWith('http') ? String(imgs[0]) : origin + imgs[0];
          const rv = await env.DB.prepare('SELECT AVG(rating) AS a, COUNT(*) AS n FROM product_reviews WHERE product_id = ? AND active = 1').bind(pid).first<{ a: number | null; n: number }>();
          const schema: Record<string, unknown> = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.name,
            description: String(p.description || '').slice(0, 500),
            image: imgs.map((i) => (String(i).startsWith('http') ? String(i) : origin + i)),
            offers: {
              '@type': 'Offer',
              url: canonical,
              priceCurrency: 'BDT',
              price: Number(p.price || 0),
              availability: Number(p.stock || 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            },
          };
          if (rv && rv.n > 0 && rv.a) schema.aggregateRating = { '@type': 'AggregateRating', ratingValue: Math.round(rv.a * 10) / 10, reviewCount: rv.n };
          jsonLd = '<script type="application/ld+json">' + escJson(schema) + '</script>';
        }
      }
    }
  } catch { /* SEO ডেটা না পেলেও পেজ চলবে */ }

  // ── head-এ যা যোগ হবে ──
  const head: string[] = [];
  const gsc = String(s.seo_gsc_code || '').trim();
  if (gsc) head.push(`<meta name="google-site-verification" content="${escAttr(gsc.replace(/<[^>]*>/g, '').trim())}">`);
  head.push(`<link rel="canonical" href="${escAttr(canonical)}">`);
  const ogTitle = pageTitle || shopName;
  const ogDesc = pageDesc || String(s.seo_description || '').trim();
  head.push(`<meta property="og:site_name" content="${escAttr(shopName)}">`);
  head.push(`<meta property="og:type" content="${ogType}">`);
  head.push(`<meta property="og:title" content="${escAttr(ogTitle)}">`);
  if (ogDesc) head.push(`<meta property="og:description" content="${escAttr(ogDesc)}">`);
  head.push(`<meta property="og:url" content="${escAttr(canonical)}">`);
  if (ogImage) head.push(`<meta property="og:image" content="${escAttr(ogImage.startsWith('http') ? ogImage : origin + ogImage)}">`);
  head.push('<meta name="twitter:card" content="summary_large_image">');
  if (path === '/product' && pageDesc) {
    head.push(`<meta name="description" content="${escAttr(pageDesc)}">`);
  }
  if (jsonLd) head.push(jsonLd);

  if (pixelId) {
    head.push(`<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');</script>`);
  }
  if (gtmId) {
    head.push(`<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');</script>`);
  }
  if (ga4Id) {
    head.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga4Id}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga4Id}');</script>`);
  }
  if (ttId) {
    head.push(`<script>!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["track","page","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.factory=function(e){return function(){var n=ttq._i&&ttq._i[e];return n&&n.apply?n.apply(ttq,arguments):ttq.push([e].concat([].slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.factory(ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.factory.call(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,n=n||{},ttq._o=ttq._o||{},ttq._o[e]=n;var o=d.createElement("script");o.type="text/javascript",o.async=!0,o.src=r+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${ttId}');ttq.page();}(window,document,'ttq');</script>`);
  }
  const customHead = String(s.trk_custom_head || '');
  if (customHead) head.push(customHead);

  const bodyStart: string[] = [];
  if (gtmId) bodyStart.push(`<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtmId}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`);
  const bodyEnd: string[] = [];
  const customBody = String(s.trk_custom_body_end || '');
  if (customBody) bodyEnd.push(customBody);

  const rewriter = new HTMLRewriter();
  if (pageTitle) {
    rewriter.on('title', { element(el) { el.setInnerContent(pageTitle); } });
  }
  if (pageDesc && path === '/') {
    rewriter.on('meta[name="description"]', { element(el) { el.setAttribute('content', pageDesc); } });
  }
  rewriter.on('head', { element(el) { el.append(head.join('\n'), { html: true }); } });
  if (bodyStart.length) rewriter.on('body', { element(el) { el.prepend(bodyStart.join('\n'), { html: true }); } });
  if (bodyEnd.length) rewriter.on('body', { element(el) { el.append(bodyEnd.join('\n'), { html: true }); } });
  return rewriter.transform(res);
};
