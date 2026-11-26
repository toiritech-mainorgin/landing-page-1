-- 0002 — প্রোডাক্ট কভার ভিডিও (অ্যাডমিন থেকে আপলোড; PDP-তে প্রথম স্লাইডে অটোপ্লে)
-- ভিডিও ফাইল D1-তে base64 চাংকে থাকে (সর্বোচ্চ ~৮MB); products.video-তে থাকে
-- সার্ভিং URL (/api/product-video?id=...) — না থাকলে খালি।

ALTER TABLE products ADD COLUMN video TEXT NOT NULL DEFAULT '';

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
