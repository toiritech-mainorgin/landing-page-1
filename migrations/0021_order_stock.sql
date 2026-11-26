-- অর্ডারের স্টক হিসাব: এই অর্ডারের জন্য প্রোডাক্ট স্টক কমানো হয়েছে কিনা (1 = কমানো হয়েছে)
ALTER TABLE orders ADD COLUMN stock_applied INTEGER NOT NULL DEFAULT 0;
