-- ব্র্যান্ড লোগো: আপলোড করা লোগো ফাইলের base64 অংশ (chunked)
CREATE TABLE IF NOT EXISTS logo_chunks (
  idx INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);
