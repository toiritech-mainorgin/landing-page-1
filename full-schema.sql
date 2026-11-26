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
-- বেস স্কিমার পরে লাগে এমন প্যাচ (মাইগ্রেশন 0018 + 0022 — বেসে নেই)
ALTER TABLE products ADD COLUMN variants TEXT NOT NULL DEFAULT '[]';
ALTER TABLE orders ADD COLUMN imported INTEGER NOT NULL DEFAULT 0;
