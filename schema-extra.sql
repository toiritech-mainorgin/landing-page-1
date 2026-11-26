-- বেস স্কিমার পরে লাগে এমন প্যাচ (মাইগ্রেশন 0018 + 0022 — বেসে নেই)
ALTER TABLE products ADD COLUMN variants TEXT NOT NULL DEFAULT '[]';
ALTER TABLE orders ADD COLUMN imported INTEGER NOT NULL DEFAULT 0;
