-- ফেভিকন: আপলোড করা ফেভিকন ফাইলের base64 অংশ (chunked) — লোগোর মতোই
CREATE TABLE IF NOT EXISTS favicon_chunks (
  idx INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);
