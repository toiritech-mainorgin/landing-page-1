-- 0012: সাধারণ মিডিয়া স্টোর — আপলোড করা ছবি chunked base64 আকারে (logo/font/video-র মতোই)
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
