-- ============================================================
-- খাঁটি গুড় (Toiri Tech) — সম্পূর্ণ ডাটাবেস স্কিমা (এক ফাইলে)
-- GB (ঘরের বাজার কপি) মাইগ্রেশন 0001–0017 একত্রিত, বাদ:
--   categories টেবিল (ক্যাটাগরি সিস্টেম নেই), support_tickets/ticket_messages (টিকিট সিস্টেম নেই)
-- যোগ: products.per_kg/details/img_pos, reviews.city, orders.district/thana, packages টেবিল
-- ============================================================

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_asess_admin ON admin_sessions(admin_id);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  old_price INTEGER,
  description TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  video TEXT NOT NULL DEFAULT '',
  sizes TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]',
  stock INTEGER NOT NULL DEFAULT 99,
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  seo_title TEXT DEFAULT '',
  seo_desc TEXT DEFAULT '',
  per_kg INTEGER NOT NULL DEFAULT 0,
  details TEXT NOT NULL DEFAULT '[]',
  img_pos TEXT NOT NULL DEFAULT 'center',
  offer_backup TEXT,
  unit_label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_videos (
  product_id TEXT PRIMARY KEY,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_video_chunks (
  product_id TEXT NOT NULL,
  idx        INTEGER NOT NULL,
  data       TEXT NOT NULL,
  PRIMARY KEY (product_id, idx)
);

CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contents TEXT NOT NULL DEFAULT '',
  kg REAL NOT NULL DEFAULT 0,
  price INTEGER NOT NULL DEFAULT 0,
  old_price INTEGER,
  badge TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT '',
  thana TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  zone TEXT NOT NULL DEFAULT 'inside',
  items TEXT NOT NULL DEFAULT '[]',
  subtotal INTEGER NOT NULL DEFAULT 0,
  discount INTEGER NOT NULL DEFAULT 0,
  delivery INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  sender_no TEXT NOT NULL DEFAULT '',
  trx_id TEXT NOT NULL DEFAULT '',
  payment_id TEXT NOT NULL DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'Unpaid',
  courier TEXT NOT NULL DEFAULT '',
  consignment_id TEXT NOT NULL DEFAULT '',
  courier_status TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New',
  stock_applied INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone, id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, id);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  role TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  image TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  q TEXT NOT NULL,
  a TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS font_chunks (
  idx  INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS logo_chunks (
  idx INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favicon_chunks (
  idx INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL DEFAULT 'image/jpeg',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media_chunks (
  media_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (media_id, idx)
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS customer_sessions (
  token_hash TEXT PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer ON customer_sessions(customer_id);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT 'Home',
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  thana TEXT NOT NULL DEFAULT '',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  customer_id INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  text TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS accounts_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'expense',
  title TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  amount INTEGER NOT NULL DEFAULT 0,
  entry_date TEXT NOT NULL DEFAULT (date('now')),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'percent',
  value INTEGER NOT NULL DEFAULT 0,
  expires_on TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── ডিফল্ট অ্যাডমিন (username: admin · password: admin123 — লগইন করে বদলে নিন) ──
INSERT OR IGNORE INTO admins (username, password_hash) VALUES
('admin', 'pbkdf2-sha256$100000$ab2a2eacaef24836f181793424d653bc$6b30d2604ea58fd5201aa9d88ceda89b37da6527d079eea821400d12739ac0fc');

-- ── ডিফল্ট সেটিংস ──────────────────────────────────────────
INSERT OR IGNORE INTO settings (key, value) VALUES
('shop_name', 'খাঁটি গুড়'),
('shop_tagline', ''),
('whatsapp', '8801700000000'),
('messenger', ''),
('phone_display', '01700-000000'),
('email', 'hello@example.com'),
('address', 'ঢাকা, বাংলাদেশ'),
('bkash_no', '01700-000000'),
('nagad_no', '01700-000000'),
('delivery_inside', '100'),
('delivery_outside', '100'),
('free_delivery_above', '0'),
('delivery_flat', '100'),
('pay_cod', '1'),
('pay_bkash', '1'),
('pay_nagad', '1'),
('announcement', ''),
('hero_title', 'খাঁটি খেজুরের গুড়ের
রাজকীয় স্বাদ'),
('hero_sub', 'ভোরের তাজা রস, ধীরে জ্বাল দেওয়া ঘন গুড় — প্রিয়জনের জন্য উপহার হোক, কিংবা নিজের পরিবারের শীতের আনন্দ।'),
('hero_image', '/img/gur3.jpg'),
('hero_image_2', ''),
('popup_enabled', '0'),
('popup_image', ''),
('popup_title', ''),
('popup_sub', ''),
('popup_link', '#packages'),
('offer_title', ''),
('offer_sub', ''),
('offer_image', ''),
('why_title', ''),
('about_text', 'আমরা সরাসরি গাছীদের কাছ থেকে সংগ্রহ করা ১০০% খাঁটি খেজুরের গুড় সারা দেশে পৌঁছে দিই — কোনো চিনি, রং বা কেমিক্যাল ছাড়া। প্রতিটি অর্ডারেই থাকছে টেস্ট করে পেমেন্টের গ্যারান্টি।'),
('hours', 'সকাল ৯টা — রাত ১০টা (সপ্তাহে ৭ দিন)'),
('facebook_url', ''),
('instagram_url', ''),
('youtube_url', ''),
('footer_quick_title', ''),
('footer_imp_title', ''),
('show_faq', '1'),
('sec_title_products', 'আমাদের গুড়'),
('sec_title_packages', 'বিশেষ প্যাকেজ'),
('sec_title_identify', 'খাঁটি গুড় চেনার উপায়'),
('sec_title_reviews', 'ক্রেতাদের ভালোবাসা'),
('sec_title_faq', 'সাধারণ প্রশ্ন'),
('trust_items', '[{"title":"ক্যাশ অন ডেলিভারি","sub":"অগ্রিম ছাড়াই অর্ডার"},{"title":"টেস্ট করে পেমেন্ট","sub":"খেয়ে দেখে তারপর টাকা"},{"title":"১০০% খাঁটি","sub":"চিনি ও কেমিক্যাল মুক্ত"},{"title":"সারাদেশে ডেলিভারি","sub":"ডেলিভারি চার্জ ৳১০০"}]'),
('identify_points', '[{"t":"স্বাদে চিনুন","d":"খাঁটি গুড় মিষ্টি ও গভীর — নোনতা বা তিতা মানেই ভেজালের লক্ষণ।","img":"/img/gur4.jpg"},{"t":"ছুঁয়ে দেখুন","d":"খাঁটি পাটালি আঙুলের চাপে সামান্য নরম; পাথরের মতো শক্ত হলে সাবধান।","img":"/img/gur3.jpg"},{"t":"রঙে বুঝুন","d":"গাঢ় বাদামি রং আর প্রাকৃতিক রসাল ভাবই খাঁটি গুড়ের পরিচয়।","img":"/img/gur2-bowl.jpg"},{"t":"ঘ্রাণে চিনুন","d":"খাঁটি গুড়ে খেজুর রসের নিজস্ব মিষ্টি ঘ্রাণ থাকে — পোড়া বা কেমিক্যালের গন্ধ মানেই সন্দেহ।","img":"/img/gur3.jpg"}]'),
('theme', '{"brand":"#D4AF37","dark":"#A8842C","accent":"#D4AF37","soft":"#221E18","bg":"#131211","surface":"#1A1815","surface2":"#221D10","text":"#ECE5D3","muted":"#B9AD8D","border":"#3A3319","radius":10,"font":"hind-siliguri","palette":"gur"}'),
('sections', '{"hero":true,"trust":true,"products":true,"identify":true,"packages":true,"reviews":true,"faq":true}'),
('license_key', ''),
('license_domain', ''),
('license_signature', ''),
('license_buyer', ''),
('license_activated_at', ''),
('setup_done', '');

-- ── প্রোডাক্ট (সব কেজি-ভিত্তিক, per_kg = 1) ─────────────────
INSERT OR IGNORE INTO products (id, name, price, old_price, description, images, stock, featured, active, sort_order, per_kg, details, img_pos) VALUES
('patali', 'পাটালি গুড়', 500, NULL, 'গোল, ঘন পাটালি — পিঠা-পায়েসের প্রাণ।', '["/img/gur3.jpg"]', 99, 0, 1, 1, 1, '["১০০% খেজুরের রস থেকে তৈরি — চিনি, রং ও কেমিক্যাল ছাড়া","স্বাস্থ্যসম্মত ফয়েল প্যাকে প্যাক করা, প্রতিটি পাটালি আলাদা","পিঠা, পায়েস, মিষ্টি কিংবা সরাসরি খাওয়ার জন্য","সংরক্ষণ: শুকনো ও ঠান্ডা জায়গায় রাখলে কয়েক মাস ভালো থাকে"]', 'right center'),
('danadar', 'দানাদার গুড়', 480, NULL, 'নলেন দানাদার — চা ও শরবতের জন্য সেরা।', '["/img/gur2-bowl.jpg"]', 99, 0, 1, 2, 1, '["নলেন রসের খাঁটি দানাদার — চিনি ও ভেজালমুক্ত","চা, কফি ও শরবতে চিনির সেরা বিকল্প","দুধ-ভাত ও পায়েসে দারুণ মানিয়ে যায়","সংরক্ষণ: বায়ুরোধী বোয়ামে রাখুন"]', 'center'),
('jhola', 'ঝোলা গুড়', 480, NULL, 'চকচকে ঘন নলেন ঝোলা — পিঠা ও ডেজার্টের সঙ্গী।', '["/img/gur4.jpg"]', 99, 0, 1, 3, 1, '["শীতের নতুন রসের ঘন নলেন ঝোলা গুড়","চিতই, ভাপা ও পাটিসাপটা পিঠার অবিচ্ছেদ্য সঙ্গী","গরম রুটি, পরোটা ও মুড়ির সাথেও জমে","সংরক্ষণ: ফ্রিজে রাখলে দীর্ঘদিন ভালো থাকে"]', 'center'),
('chocolate', 'চকলেট গুড়', 600, NULL, 'প্রিমিয়াম বিজ চকলেট গুড় — সরাসরি খাওয়ার মজাই আলাদা।', '["/img/gur3.jpg"]', 99, 0, 1, 4, 1, '["প্রিমিয়াম বিজ (চকলেট) গুড় — ঘন ও গাঢ় স্বাদের","সরাসরি স্ন্যাকস হিসেবে খাওয়ার জন্য সেরা","দুধ, রুটি বা পিঠার সাথে মানানসই","সংরক্ষণ: শুকনো জায়গায়, ঢাকনা বন্ধ করে রাখুন"]', 'left center');

-- ── প্যাকেজ / কম্বো ─────────────────────────────────────────
INSERT OR IGNORE INTO packages (id, name, contents, kg, price, old_price, badge, description, items, active, sort_order) VALUES
('family', 'ফ্যামিলি কম্বো', 'পাটালি ১ কেজি + ঝোলা ১ কেজি', 2, 900, 980, '', 'ছোট পরিবারের শীতের সেরা জুটি — পিঠা আর পায়েস দুটোই কভার।', '[{"id":"patali","kg":1},{"id":"jhola","kg":1}]', 1, 1),
('mega', 'মেগা সেভার প্যাক', 'পাটালি ২ কেজি + দানাদার ১ কেজি', 3, 1350, 1480, 'সবচেয়ে জনপ্রিয়', 'পুরো শীতের স্টক এক প্যাকে — কেজিপ্রতি সবচেয়ে সাশ্রয়ী।', '[{"id":"patali","kg":2},{"id":"danadar","kg":1}]', 1, 2),
('gift', 'রয়্যাল গিফট প্যাক', 'চার ধরনের গুড় ১ কেজি করে, প্রিমিয়াম গিফট বক্সে', 4, 1900, 2060, '', 'পাটালি, দানাদার, ঝোলা ও চকলেট গুড় — প্রিয়জনের জন্য রাজকীয় উপহার।', '[{"id":"patali","kg":1},{"id":"danadar","kg":1},{"id":"jhola","kg":1},{"id":"chocolate","kg":1}]', 1, 3);

-- ── রিভিউ ───────────────────────────────────────────────────
INSERT OR IGNORE INTO reviews (name, text, rating, city, image, active, sort_order) VALUES
('তানিয়া', 'উপহার হিসেবে পাঠিয়েছিলাম শ্বশুরবাড়িতে — সবাই জিজ্ঞেস করেছে কোথা থেকে নিলাম।', 5, 'ঢাকা', '/img/customers/c1.jpg', 1, 1),
('মাহমুদ', 'প্যাকেজিংটাই এত সুন্দর, খুলতেই গুড়ের ঘ্রাণ। স্বাদ তো আছেই।', 5, 'রাজশাহী', '/img/customers/c2.jpg', 1, 2),
('রুমা আক্তার', 'গিফট প্যাকটা খুলেই সবাই মুগ্ধ — বক্স, প্যাকেজিং, সবকিছুই একদম প্রিমিয়াম।', 5, 'চট্টগ্রাম', '/img/customers/c3.jpg', 1, 3),
('সাকিব হাসান', 'ঝোলা গুড় দিয়ে ভাপা পিঠা বানিয়েছি — একদম ছোটবেলার সেই স্বাদ ফিরে এলো।', 5, 'সিলেট', '/img/customers/c4.jpg', 1, 4);

-- ── FAQ ─────────────────────────────────────────────────────
INSERT OR IGNORE INTO faqs (q, a, active, sort_order) VALUES
('গুড় কতদিন সংরক্ষণ করা যায়?', 'শুকনো ও ঠান্ডা জায়গায় রাখলে পাটালি গুড় কয়েক মাস ভালো থাকে। ঝোলা গুড় ফ্রিজে রাখলে আরও দীর্ঘদিন সংরক্ষণ করা যায়।', 1, 1),
('ডেলিভারি কতদিনে পাব?', 'সারাদেশে সাধারণত ২–৪ দিনে পৌঁছে যায়। অর্ডারের পর আমরা কল করে কনফার্ম করি।', 1, 2),
('পছন্দ না হলে?', 'ডেলিভারি ম্যানের সামনে টেস্ট করে পছন্দ না হলে পেমেন্ট করতে হবে না — গুড় ফেরত নিয়ে যাওয়া হবে।', 1, 3),
('পেমেন্ট কীভাবে করব?', 'ক্যাশ অন ডেলিভারিতে পণ্য হাতে পেয়ে টাকা দিতে পারবেন। চাইলে বিকাশ বা নগদে Send Money করেও অর্ডার করা যায়।', 1, 4);

-- ── পেজসমূহ ────────────────────────────────────────────────
INSERT OR IGNORE INTO pages (slug, title, body) VALUES
('about', 'আমাদের সম্পর্কে', 'আমরা সরাসরি গাছীদের কাছ থেকে সংগ্রহ করা ১০০% খাঁটি খেজুরের গুড় সারা দেশে পৌঁছে দিই — কোনো চিনি, রং বা কেমিক্যাল ছাড়া। শীতের ভোরে সংগ্রহ করা তাজা রস ঐতিহ্যবাহী পদ্ধতিতে জ্বাল দিয়ে তৈরি হয় প্রতিটি পাটালি, ঝোলা আর দানাদার গুড়।

প্রতিটি অর্ডার পাঠানোর আগে ওজন ও মান যাচাই করা হয়, আর প্রতিটি ডেলিভারিতেই থাকছে টেস্ট করে পেমেন্টের গ্যারান্টি — পছন্দ না হলে টাকা দেওয়ার কোনো বাধ্যবাধকতা নেই। যেকোনো প্রশ্নে WhatsApp-এ মেসেজ করুন, আমরা যত দ্রুত সম্ভব উত্তর দিই।'),
('privacy', 'Privacy Policy', 'Your privacy matters to us. This policy explains what information we collect, why we collect it, and how we protect it.

What we collect
- Your name, phone number and delivery address — so we can process and deliver your order.
- Your email address (optional) — for order updates if you choose to provide it.
- Payment references such as your mobile banking number and transaction ID — only to verify your payment.

How we use it
- To confirm, pack and deliver your order, and to contact you about it when needed.
- To provide customer support and handle returns or refunds.
- We never sell, rent or share your personal information with any third party for marketing.

Cookies
This website stores small pieces of data (such as your cart) in your own browser so the shop works properly. We do not use them to track you across other websites.

Data security
Your information is stored securely and is only accessible to our team members who need it to serve your order.

Your rights
You may ask us at any time what information we hold about you, or ask us to delete it. Contact us through the Contact page or WhatsApp.

Changes to this policy
We may update this policy from time to time. The current version will always be available on this page.'),
('refund', 'Refund & Return Policy', 'ডেলিভারির সময় গুড় টেস্ট করে পছন্দ না হলে পেমেন্ট করতে হবে না — গুড় ফেরত নিয়ে যাওয়া হবে। ভুল বা ক্ষতিগ্রস্ত পণ্য গেলে জানানোর ২৪ ঘণ্টার মধ্যে যাচাই করে রিপ্লেসমেন্ট বা সম্পূর্ণ রিফান্ড দেওয়া হয়।

Conditions
- The product must be unused and in its original packaging (except taste-testing at delivery).
- Products damaged by the customer cannot be returned.

Refunds
Refunds are sent to the same mobile banking number you paid from, within 3–5 working days after verification. For cash on delivery orders, the refund is sent to your bKash / Nagad number.'),
('delivery', 'Delivery Information', 'সারা দেশে ফ্ল্যাট ডেলিভারি চার্জ প্রযোজ্য (চেকআউটে দেখানো হয়)। যেকোনো প্যাকেজ/কম্বো অর্ডারে ডেলিভারি সম্পূর্ণ ফ্রি।

সারাদেশে সাধারণত ২–৪ কর্মদিবসে ডেলিভারি পৌঁছে যায়। অর্ডারের পর আমাদের টিম কল করে ঠিকানা কনফার্ম করতে পারে — ফোনটি হাতের কাছে রাখুন যাতে কুরিয়ার সহজে ডেলিভারি করতে পারে।'),
('terms', 'Terms & Conditions', 'By placing an order on this website, you agree to the following terms.

1. Orders: After you place an order, our team may call to confirm it. An order is final only after confirmation.
2. Prices: All prices are shown in Bangladeshi Taka (৳) and may change without prior notice. The price shown at checkout is the price you pay.
3. Payment: We accept Cash on Delivery and mobile banking (bKash / Nagad Send Money or merchant gateway). For mobile banking orders, payment must be completed before dispatch.
4. Delivery: Delivery times are estimates. Delays caused by courier or circumstances beyond our control are not our liability, but we will always keep you informed.
5. Returns: Please see our Refund & Return Policy page for return and refund conditions.
6. Product accuracy: We work hard to keep product photos and descriptions accurate. Natural products may vary slightly in colour or weight.');
