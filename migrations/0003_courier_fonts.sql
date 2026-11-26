-- 0003 — কুরিয়ার ইন্টিগ্রেশন (Pathao/Steadfast) + কাস্টম ফন্ট
-- orders-এ কুরিয়ারের তথ্য; font_chunks-এ অ্যাডমিনের আপলোড করা ফন্ট (base64 চাংক)।

ALTER TABLE orders ADD COLUMN courier TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN consignment_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN courier_status TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS font_chunks (
  idx  INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);
