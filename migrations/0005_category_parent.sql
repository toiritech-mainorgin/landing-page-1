-- 0005: Category parent (subcategories) + demo structure restructured like the reference shop.
-- Top-level categories get parent = ''; a subcategory's parent holds the top-level category id.
ALTER TABLE categories ADD COLUMN parent TEXT NOT NULL DEFAULT '';

-- New top-level categories
INSERT OR IGNORE INTO categories (id, name, image, sort_order, active, parent) VALUES
('oil-ghee', 'Cooking Oils', '/img/demo/p-mustard-oil.jpg', 2, 1, ''),
('beverage', 'Tea & Drinks', '/img/demo/cat-tea.jpg', 6, 1, ''),
('rice', 'Rice & Grains', '/img/demo/cat-rice.jpg', 7, 1, ''),
('flours', 'Atta & Lentils', '/img/demo/cat-flour.jpg', 8, 1, ''),
('certified', 'Organic Picks', '/img/demo/p-honey-nuts.jpg', 9, 1, ''),
('pickle', 'Pickles & Chutney', '/img/demo/cat-pickle.jpg', 10, 1, '');

-- Subcategories
INSERT OR IGNORE INTO categories (id, name, image, sort_order, active, parent) VALUES
('black-seed-honey', 'Kalojira Honey', '/img/demo/p-honey.jpg', 11, 1, 'honey'),
('flower-honey', 'Lychee Honey', '/img/demo/p-honey.jpg', 12, 1, 'honey'),
('mustard-oil', 'Deshi Mustard Oil', '/img/demo/p-mustard-oil.jpg', 13, 1, 'oil-ghee'),
('olive-oil', 'Imported Olive Oil', '/img/demo/p-olive-oil.jpg', 14, 1, 'oil-ghee'),
('ajwa', 'Ajwa Premium', '/img/demo/p-dates.jpg', 16, 1, 'dates'),
('medjool', 'Medjool Jumbo', '/img/demo/p-dates.jpg', 17, 1, 'dates'),
('masala-combo', 'Special Masalas', '/img/demo/p-spice.jpg', 18, 1, 'spices'),
('spice-powder', 'Ground Spices', '/img/demo/p-spice.jpg', 19, 1, 'spices');

-- Ghee becomes a subcategory of Oil & Ghee
UPDATE categories SET parent = 'oil-ghee', sort_order = 15 WHERE id = 'ghee';

-- Top-level ordering like the reference shop
UPDATE categories SET sort_order = 1 WHERE id = 'honey';
UPDATE categories SET sort_order = 3 WHERE id = 'dates';
UPDATE categories SET sort_order = 4 WHERE id = 'spices';
UPDATE categories SET sort_order = 5 WHERE id = 'nuts';

-- Reassign demo products into subcategories
UPDATE products SET category_id = 'black-seed-honey' WHERE id = 'p-black-seed-honey';
UPDATE products SET category_id = 'flower-honey' WHERE id = 'p-lychee-honey';
UPDATE products SET category_id = 'mustard-oil' WHERE category_id = 'cooking';
UPDATE products SET category_id = 'olive-oil' WHERE id = 'p-olive-oil';
UPDATE products SET category_id = 'ajwa' WHERE id = 'p-ajwa-dates';
UPDATE products SET category_id = 'medjool' WHERE id = 'p-medjool-dates';
UPDATE products SET category_id = 'masala-combo' WHERE id = 'p-shahi-masala';
UPDATE products SET category_id = 'spice-powder' WHERE id = 'p-mixed-spice';

-- Old flat categories removed
DELETE FROM categories WHERE id IN ('cooking', 'oil');
