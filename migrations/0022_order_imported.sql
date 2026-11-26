-- Import করা অর্ডার চেনার ফ্ল্যাগ: এগুলোর স্টক-প্রভাব পুরনো সাইটেই হয়ে গেছে,
-- তাই স্ট্যাটাস বদলালেও এই সাইটে স্টক নড়বে না (admin/orders/[id] এই ফ্ল্যাগ দেখে)।
ALTER TABLE orders ADD COLUMN imported INTEGER NOT NULL DEFAULT 0;
