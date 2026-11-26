-- দামের একক লেবেল: 'কেজি' বা কাস্টম (কৌটা/বোতল/লিটার…) — খালি মানে একক ছাড়া সাধারণ দাম
ALTER TABLE products ADD COLUMN unit_label TEXT NOT NULL DEFAULT '';
-- ব্যাকফিল: যেসব পণ্য আগে per_kg ছিল, সেগুলোর একক 'কেজি'
UPDATE products SET unit_label = 'কেজি' WHERE per_kg = 1;
