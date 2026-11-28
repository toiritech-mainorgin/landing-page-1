// স্বয়ংক্রিয়ভাবে তৈরি (build-worker.mjs) — হাতে বদলাবেন না।
import * as r0 from './functions/api/payments/bkash/callback';
import * as r1 from './functions/api/payments/nagad/callback';
import * as r2 from './functions/api/payments/bkash/create';
import * as r3 from './functions/api/payments/nagad/create';
import * as r4 from './functions/api/admin/products/video';
import * as r5 from './functions/api/admin/product-reviews';
import * as r6 from './functions/api/admin/courier-test';
import * as r7 from './functions/api/admin/packages/[id]';
import * as r8 from './functions/api/admin/products/[id]';
import * as r9 from './functions/api/customer/addresses';
import * as r10 from './functions/api/customer/password';
import * as r11 from './functions/api/customer/register';
import * as r12 from './functions/api/admin/bkash-test';
import * as r13 from './functions/api/admin/nagad-test';
import * as r14 from './functions/api/admin/orders/[id]';
import * as r15 from './functions/api/customer/coupons';
import * as r16 from './functions/api/customer/profile';
import * as r17 from './functions/api/customer/reviews';
import * as r18 from './functions/api/admin/customers';
import * as r19 from './functions/api/customer/delete';
import * as r20 from './functions/api/customer/logout';
import * as r21 from './functions/api/admin/accounts';
import * as r22 from './functions/api/admin/packages';
import * as r23 from './functions/api/admin/products';
import * as r24 from './functions/api/admin/settings';
import * as r25 from './functions/api/customer/login';
import * as r26 from './functions/api/admin/content';
import * as r27 from './functions/api/admin/coupons';
import * as r28 from './functions/api/admin/courier';
import * as r29 from './functions/api/admin/favicon';
import * as r30 from './functions/api/admin/license';
import * as r31 from './functions/api/orders/coupon';
import * as r32 from './functions/api/admin/export';
import * as r33 from './functions/api/admin/import';
import * as r34 from './functions/api/admin/logout';
import * as r35 from './functions/api/admin/offers';
import * as r36 from './functions/api/admin/orders';
import * as r37 from './functions/api/orders/track';
import * as r38 from './functions/api/admin/login';
import * as r39 from './functions/api/admin/media';
import * as r40 from './functions/api/admin/stats';
import * as r41 from './functions/api/customer/me';
import * as r42 from './functions/api/admin/font';
import * as r43 from './functions/api/admin/logo';
import * as r44 from './functions/api/feed/meta';
import * as r45 from './functions/api/admin/me';
import * as r46 from './functions/api/product-video';
import * as r47 from './functions/api/site-config';
import * as r48 from './functions/api/media/[id]';
import * as r49 from './functions/api/packages';
import * as r50 from './functions/api/products';
import * as r51 from './functions/api/favicon';
import * as r52 from './functions/api/reviews';
import * as r53 from './functions/api/orders';
import * as r54 from './functions/api/setup';
import * as r55 from './functions/api/font';
import * as r56 from './functions/api/logo';
import * as r57 from './functions/sitemap.xml';
import * as r58 from './functions/robots.txt';

export const routes = [
  { pattern: "/api/payments/bkash/callback", keys: [], regex: new RegExp("^/api/payments/bkash/callback/?$"), mod: r0 },
  { pattern: "/api/payments/nagad/callback", keys: [], regex: new RegExp("^/api/payments/nagad/callback/?$"), mod: r1 },
  { pattern: "/api/payments/bkash/create", keys: [], regex: new RegExp("^/api/payments/bkash/create/?$"), mod: r2 },
  { pattern: "/api/payments/nagad/create", keys: [], regex: new RegExp("^/api/payments/nagad/create/?$"), mod: r3 },
  { pattern: "/api/admin/products/video", keys: [], regex: new RegExp("^/api/admin/products/video/?$"), mod: r4 },
  { pattern: "/api/admin/product-reviews", keys: [], regex: new RegExp("^/api/admin/product-reviews/?$"), mod: r5 },
  { pattern: "/api/admin/courier-test", keys: [], regex: new RegExp("^/api/admin/courier-test/?$"), mod: r6 },
  { pattern: "/api/admin/packages/:id", keys: ["id"], regex: new RegExp("^/api/admin/packages/([^/]+)/?$"), mod: r7 },
  { pattern: "/api/admin/products/:id", keys: ["id"], regex: new RegExp("^/api/admin/products/([^/]+)/?$"), mod: r8 },
  { pattern: "/api/customer/addresses", keys: [], regex: new RegExp("^/api/customer/addresses/?$"), mod: r9 },
  { pattern: "/api/customer/password", keys: [], regex: new RegExp("^/api/customer/password/?$"), mod: r10 },
  { pattern: "/api/customer/register", keys: [], regex: new RegExp("^/api/customer/register/?$"), mod: r11 },
  { pattern: "/api/admin/bkash-test", keys: [], regex: new RegExp("^/api/admin/bkash-test/?$"), mod: r12 },
  { pattern: "/api/admin/nagad-test", keys: [], regex: new RegExp("^/api/admin/nagad-test/?$"), mod: r13 },
  { pattern: "/api/admin/orders/:id", keys: ["id"], regex: new RegExp("^/api/admin/orders/([^/]+)/?$"), mod: r14 },
  { pattern: "/api/customer/coupons", keys: [], regex: new RegExp("^/api/customer/coupons/?$"), mod: r15 },
  { pattern: "/api/customer/profile", keys: [], regex: new RegExp("^/api/customer/profile/?$"), mod: r16 },
  { pattern: "/api/customer/reviews", keys: [], regex: new RegExp("^/api/customer/reviews/?$"), mod: r17 },
  { pattern: "/api/admin/customers", keys: [], regex: new RegExp("^/api/admin/customers/?$"), mod: r18 },
  { pattern: "/api/customer/delete", keys: [], regex: new RegExp("^/api/customer/delete/?$"), mod: r19 },
  { pattern: "/api/customer/logout", keys: [], regex: new RegExp("^/api/customer/logout/?$"), mod: r20 },
  { pattern: "/api/admin/accounts", keys: [], regex: new RegExp("^/api/admin/accounts/?$"), mod: r21 },
  { pattern: "/api/admin/packages", keys: [], regex: new RegExp("^/api/admin/packages/?$"), mod: r22 },
  { pattern: "/api/admin/products", keys: [], regex: new RegExp("^/api/admin/products/?$"), mod: r23 },
  { pattern: "/api/admin/settings", keys: [], regex: new RegExp("^/api/admin/settings/?$"), mod: r24 },
  { pattern: "/api/customer/login", keys: [], regex: new RegExp("^/api/customer/login/?$"), mod: r25 },
  { pattern: "/api/admin/content", keys: [], regex: new RegExp("^/api/admin/content/?$"), mod: r26 },
  { pattern: "/api/admin/coupons", keys: [], regex: new RegExp("^/api/admin/coupons/?$"), mod: r27 },
  { pattern: "/api/admin/courier", keys: [], regex: new RegExp("^/api/admin/courier/?$"), mod: r28 },
  { pattern: "/api/admin/favicon", keys: [], regex: new RegExp("^/api/admin/favicon/?$"), mod: r29 },
  { pattern: "/api/admin/license", keys: [], regex: new RegExp("^/api/admin/license/?$"), mod: r30 },
  { pattern: "/api/orders/coupon", keys: [], regex: new RegExp("^/api/orders/coupon/?$"), mod: r31 },
  { pattern: "/api/admin/export", keys: [], regex: new RegExp("^/api/admin/export/?$"), mod: r32 },
  { pattern: "/api/admin/import", keys: [], regex: new RegExp("^/api/admin/import/?$"), mod: r33 },
  { pattern: "/api/admin/logout", keys: [], regex: new RegExp("^/api/admin/logout/?$"), mod: r34 },
  { pattern: "/api/admin/offers", keys: [], regex: new RegExp("^/api/admin/offers/?$"), mod: r35 },
  { pattern: "/api/admin/orders", keys: [], regex: new RegExp("^/api/admin/orders/?$"), mod: r36 },
  { pattern: "/api/orders/track", keys: [], regex: new RegExp("^/api/orders/track/?$"), mod: r37 },
  { pattern: "/api/admin/login", keys: [], regex: new RegExp("^/api/admin/login/?$"), mod: r38 },
  { pattern: "/api/admin/media", keys: [], regex: new RegExp("^/api/admin/media/?$"), mod: r39 },
  { pattern: "/api/admin/stats", keys: [], regex: new RegExp("^/api/admin/stats/?$"), mod: r40 },
  { pattern: "/api/customer/me", keys: [], regex: new RegExp("^/api/customer/me/?$"), mod: r41 },
  { pattern: "/api/admin/font", keys: [], regex: new RegExp("^/api/admin/font/?$"), mod: r42 },
  { pattern: "/api/admin/logo", keys: [], regex: new RegExp("^/api/admin/logo/?$"), mod: r43 },
  { pattern: "/api/feed/meta", keys: [], regex: new RegExp("^/api/feed/meta/?$"), mod: r44 },
  { pattern: "/api/admin/me", keys: [], regex: new RegExp("^/api/admin/me/?$"), mod: r45 },
  { pattern: "/api/product-video", keys: [], regex: new RegExp("^/api/product-video/?$"), mod: r46 },
  { pattern: "/api/site-config", keys: [], regex: new RegExp("^/api/site-config/?$"), mod: r47 },
  { pattern: "/api/media/:id", keys: ["id"], regex: new RegExp("^/api/media/([^/]+)/?$"), mod: r48 },
  { pattern: "/api/packages", keys: [], regex: new RegExp("^/api/packages/?$"), mod: r49 },
  { pattern: "/api/products", keys: [], regex: new RegExp("^/api/products/?$"), mod: r50 },
  { pattern: "/api/favicon", keys: [], regex: new RegExp("^/api/favicon/?$"), mod: r51 },
  { pattern: "/api/reviews", keys: [], regex: new RegExp("^/api/reviews/?$"), mod: r52 },
  { pattern: "/api/orders", keys: [], regex: new RegExp("^/api/orders/?$"), mod: r53 },
  { pattern: "/api/setup", keys: [], regex: new RegExp("^/api/setup/?$"), mod: r54 },
  { pattern: "/api/font", keys: [], regex: new RegExp("^/api/font/?$"), mod: r55 },
  { pattern: "/api/logo", keys: [], regex: new RegExp("^/api/logo/?$"), mod: r56 },
  { pattern: "/sitemap.xml", keys: [], regex: new RegExp("^/sitemap\\.xml/?$"), mod: r57 },
  { pattern: "/robots.txt", keys: [], regex: new RegExp("^/robots\\.txt/?$"), mod: r58 },
];
