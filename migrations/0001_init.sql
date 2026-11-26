-- Classic Shop (Toiri Tech টেমপ্লেট) — মূল ডাটাবেস
-- সেটিংস KV, অ্যাডমিন, ক্যাটাগরি, পণ্য, অর্ডার, রিভিউ, FAQ, পেজ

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

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  old_price INTEGER,
  description TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  sizes TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]',
  stock INTEGER NOT NULL DEFAULT 99,
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_id, active);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  zone TEXT NOT NULL DEFAULT 'inside',
  items TEXT NOT NULL DEFAULT '[]',
  subtotal INTEGER NOT NULL DEFAULT 0,
  delivery INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  sender_no TEXT NOT NULL DEFAULT '',
  trx_id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone, id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, id);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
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

-- ── ডিফল্ট সেটিংস ──────────────────────────────────────────
INSERT OR IGNORE INTO settings (key, value) VALUES
('shop_name', 'Your Brand'),
('shop_tagline', 'PURE • ORGANIC • AUTHENTIC'),
('whatsapp', '8801700000000'),
('phone_display', '01700-000000'),
('email', 'hello@example.com'),
('address', 'Dhaka, Bangladesh'),
('bkash_no', '01700-000000'),
('nagad_no', '01700-000000'),
('delivery_inside', '60'),
('delivery_outside', '120'),
('free_delivery_above', '1500'),
('announcement', ''),
('hero_title', ''),
('hero_sub', ''),
('hero_image', '/img/demo/hero-banner.jpg'),
('hero_image_2', '/img/demo/hero-banner-2.jpg'),
('popup_enabled', '0'),
('popup_link', '/category?c=offer'),
('offer_title', 'Special Offer'),
('offer_sub', 'Special discounts on premium spices, ghee and honey — order while stock lasts.'),
('offer_image', '/img/demo/offer-banner.jpg'),
('why_title', ''),
('facebook_url', ''),
('instagram_url', ''),
('youtube_url', ''),
('show_categories', '1'),
('show_offer', '1'),
('show_reviews', '1'),
('show_faq', '1'),
('theme', '{"brand":"#F58220","dark":"#0A2F2A","accent":"#FFA726","soft":"#F7F3EC","radius":10,"font":"poppins","palette":"ghorer"}'),
('sections', '{"hero":true,"categories":true,"topselling":true,"catsections":true,"justforyou":true,"testimonials":true}'),
('license_key', ''),
('license_domain', ''),
('license_signature', ''),
('license_buyer', ''),
('license_activated_at', ''),
('setup_done', '');

INSERT OR IGNORE INTO settings (key, value) VALUES
('hero_tag', ''),
('stats_list', '');

-- ── ডেমো ক্যাটাগরি ─────────────────────────────────────────
INSERT OR IGNORE INTO categories (id, name, image, sort_order, active) VALUES
('honey', 'Pure Honey', '/img/demo/p-honey.jpg', 1, 1),
('dates', 'Premium Dates', '/img/demo/p-dates.jpg', 2, 1),
('cooking', 'Cooking Essentials', '/img/demo/p-mustard-oil.jpg', 3, 1),
('nuts', 'Healthy Nuts', '/img/demo/p-cashew.jpg', 4, 1),
('ghee', 'Pure Gawa Ghee', '/img/demo/p-ghee.jpg', 5, 1),
('oil', 'Oil', '/img/demo/p-olive-oil.jpg', 6, 1),
('spices', 'Spices & Masalas', '/img/demo/p-spice.jpg', 7, 1);

-- ── ডেমো পণ্য (অ্যাডমিন প্যানেল থেকে বদলে নিন) ────────────
INSERT OR IGNORE INTO products (id, name, category_id, price, old_price, description, images, sizes, colors, stock, featured, active, sort_order) VALUES
('p-black-seed-honey', 'Kalojira Honey 1kg', 'honey', 2300, 2500, 'Pure black seed (kalojira) honey collected from trusted beekeepers. Thick, dark and rich in natural enzymes — a spoonful every morning keeps you energised all day.', '["/img/demo/p-honey.jpg","/img/demo/p-honey-light.jpg"]', '[]', '[]', 60, 1, 1, 1),
('p-honey-nuts', 'Honey Nuts 800gm', 'honey', 1450, 1650, 'Premium mixed nuts soaked in pure raw honey — almonds, cashews and walnuts in every jar. A healthy snack for the whole family.', '["/img/demo/p-honey-nuts.jpg"]', '[]', '[]', 45, 1, 1, 2),
('p-mustard-oil-5l', 'Deshi Mustard Oil 5 Liter', 'cooking', 1150, 1350, 'Cold-pressed deshi mustard oil from traditional ghani — strong pungency, deep golden colour, perfect for fish curry, bhorta and everyday cooking.', '["/img/demo/p-mustard-oil.jpg"]', '[]', '[]', 80, 1, 1, 3),
('p-ajwa-dates', 'Ajwa Premium Dates 1kg', 'dates', 1850, 2100, 'Original Ajwa dates imported from Madinah — soft, dark and naturally sweet. Packed hygienically to keep freshness locked in.', '["/img/demo/p-dates.jpg"]', '[]', '[]', 50, 1, 1, 4),
('p-gawa-ghee', 'Gawa Ghee 1kg', 'ghee', 1250, 1320, 'Traditional gawa ghee made from pure cow milk cream — grainy texture and rich aroma. Perfect for polao, khichuri, sweets and everyday cooking.', '["/img/demo/p-ghee.jpg"]', '[]', '[]', 70, 0, 1, 5),
('p-cashew', 'Cashew Nuts 1kg', 'nuts', 1350, 1500, 'Premium whole cashew nuts — crunchy, fresh and protein-rich. Great as a snack, or for cooking and desserts.', '["/img/demo/p-cashew.jpg"]', '[]', '[]', 55, 0, 1, 6),
('p-shahi-masala', 'Shahi Masala Combo', 'spices', 850, 950, 'A combo of hand-ground shahi spices — garam masala, kala bhuna masala and biryani masala. No colour, no filler, only pure spices.', '["/img/demo/p-spice.jpg"]', '[]', '[]', 90, 0, 1, 7),
('p-olive-oil', 'Cold Pressed Olive Oil 500ml', 'oil', 990, 1150, 'Extra virgin organic olive oil — cold pressed from handpicked olives. Ideal for salads, light cooking and skin care.', '["/img/demo/p-olive-oil.jpg"]', '[]', '[]', 40, 0, 1, 8),
('p-lychee-honey', 'Lychee Flower Honey 500g', 'honey', 650, NULL, 'Light and fragrant honey from lychee orchards — mild sweetness children love. 100% raw and unprocessed.', '["/img/demo/p-honey-light.jpg"]', '[]', '[]', 75, 0, 1, 9),
('p-mustard-oil-1l', 'Deshi Mustard Oil 1 Liter', 'cooking', 320, 360, 'Same ghani-pressed deshi mustard oil in a handy 1 liter bottle — pure, pungent and free from any mixture.', '["/img/demo/p-mustard-oil.jpg"]', '[]', '[]', 120, 0, 1, 10),
('p-medjool-dates', 'Medjool Dates 500g', 'dates', 950, NULL, 'Jumbo Medjool dates — soft, juicy and caramel-sweet. A premium natural energy snack, rich in fibre and potassium.', '["/img/demo/p-dates-box.jpg"]', '[]', '[]', 65, 0, 1, 11),
('p-mixed-spice', 'Mixed Spice Powder 500gm', 'spices', 420, NULL, 'Everyday mixed spice powder — turmeric, cumin, coriander and chilli ground fresh in small batches for full flavour.', '["/img/demo/p-spice.jpg"]', '[]', '[]', 100, 0, 1, 12);

-- ── ডেমো রিভিউ ─────────────────────────────────────────────
INSERT OR IGNORE INTO reviews (name, text, rating, active, sort_order) VALUES
('Ariful Islam', 'The honey is absolutely pure — I searched many places and finally found the real thing here. I take a spoon every morning and feel lighter.', 5, 1, 1),
('Sharmin Akter', 'You can tell it is pure gawa ghee just from the aroma. I cooked polao with it and the whole house smelled wonderful.', 5, 1, 2),
('Rafikul Islam', 'The dates are very fresh and big in size. I received delivery within two days of ordering.', 5, 1, 3),
('Nusrat Jahan', 'Cash on delivery made it easy to order with confidence. The packaging was done with great care.', 5, 1, 4),
('Kamrul Hasan', 'The mustard oil is pungent, just like traditional ghani oil. The price is reasonable compared to the market too.', 4, 1, 5);

-- ── ডেমো FAQ ───────────────────────────────────────────────
INSERT OR IGNORE INTO faqs (q, a, active, sort_order) VALUES
('How long does delivery take?', 'Usually 24–48 hours inside Dhaka, and 2–4 working days outside Dhaka.', 1, 1),
('How do I pay?', 'Cash on delivery (pay when you receive the product) is the easiest option. You can also pay in advance via bKash/Nagad.', 1, 2),
('What if there is a problem with the product?', 'Please check the product at delivery. If you receive a defective product, let us know within 24 hours and we will arrange a replacement or refund.', 1, 3),
('How do I know my order status?', 'Enter your phone number on the Track Your Order page to see the latest status.', 1, 4);

-- ── পেজসমূহ ────────────────────────────────────────────────
INSERT OR IGNORE INTO pages (slug, title, body) VALUES
('about', 'About Us', 'We are a careful online grocery shop — a trusted address for pure honey, dates, ghee, deshi mustard oil and spices. Our one goal is to deliver adulteration-free, authentic products to your door.

Every product is verified by us before it is listed. If you have any question, message us on WhatsApp anytime — we reply as quickly as possible.'),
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
This website stores small pieces of data (such as your cart and wishlist) in your own browser so the shop works properly. We do not use them to track you across other websites.

Data security
Your information is stored securely and is only accessible to our team members who need it to serve your order.

Your rights
You may ask us at any time what information we hold about you, or ask us to delete it. Contact us through the Contact page or WhatsApp.

Changes to this policy
We may update this policy from time to time. The current version will always be available on this page.'),
('refund', 'Refund & Return Policy', 'If you receive a defective, damaged or wrong product, let us know within 24 hours of delivery with a photo if possible — after verification we will send a replacement or refund the full amount.

Conditions
- The product must be unused and in its original packaging.
- Used products, or products damaged by the customer, cannot be returned.
- For food items, please check the product at the time of delivery whenever possible.

Refunds
Refunds are sent to the same mobile banking number you paid from, within 3–5 working days after we receive and verify the returned product. For cash on delivery orders, the refund is sent to your bKash / Nagad number.'),
('delivery', 'Delivery Information', 'Inside Dhaka, delivery is charged at the applicable rate shown at checkout; outside Dhaka, orders are sent via courier at the applicable rate.

Delivery is completely free on orders above the amount shown on the homepage announcement (when a free-delivery offer is active). Inside Dhaka, delivery usually takes 24–48 hours; outside Dhaka, 3–5 working days depending on the courier.

After ordering, our team may call to confirm your address. Please keep your phone reachable so the courier can deliver smoothly.'),
('terms', 'Terms & Conditions', 'By placing an order on this website, you agree to the following terms.

1. Orders: After you place an order, our team may call to confirm it. An order is final only after confirmation.
2. Prices: All prices are shown in Bangladeshi Taka (৳) and may change without prior notice. The price shown at checkout is the price you pay.
3. Payment: We accept Cash on Delivery and mobile banking (bKash / Nagad Send Money). For mobile banking orders, payment must be completed before dispatch.
4. Delivery: Delivery times are estimates. Delays caused by courier or circumstances beyond our control are not our liability, but we will always keep you informed.
5. Returns: Please see our Refund & Return Policy page for return and refund conditions.
6. Product accuracy: We work hard to keep product photos and descriptions accurate. Natural products may vary slightly in colour or weight.');
