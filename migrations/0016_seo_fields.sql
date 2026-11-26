-- 0016: per-product and per-category SEO fields (meta title + description overrides)
ALTER TABLE products ADD COLUMN seo_title TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN seo_desc TEXT DEFAULT '';
ALTER TABLE categories ADD COLUMN seo_title TEXT DEFAULT '';
ALTER TABLE categories ADD COLUMN seo_desc TEXT DEFAULT '';
