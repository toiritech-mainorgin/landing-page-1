-- Offers: মূল দাম ব্যাকআপ — অফার বসালে price/old_price বদলায়, সরালে backup থেকে হুবহু ফেরত আসে
ALTER TABLE products ADD COLUMN offer_backup TEXT;
