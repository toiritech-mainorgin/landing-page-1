-- 0007: Audit fixes — order discount column, full policy pages, correct demo images, hero slide 2
ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0;

-- Terms & Conditions page (checkout's terms link points here)
INSERT OR IGNORE INTO pages (slug, title, body) VALUES
('terms', 'Terms & Conditions', 'By placing an order on this website, you agree to the following terms.

1. Orders: After you place an order, our team may call to confirm it. An order is final only after confirmation.
2. Prices: All prices are shown in Bangladeshi Taka (৳) and may change without prior notice. The price shown at checkout is the price you pay.
3. Payment: We accept Cash on Delivery and mobile banking (bKash / Nagad Send Money). For mobile banking orders, payment must be completed before dispatch.
4. Delivery: Delivery times are estimates. Delays caused by courier or circumstances beyond our control are not our liability, but we will always keep you informed.
5. Returns: Please see our Refund & Return Policy page for return and refund conditions.
6. Product accuracy: We work hard to keep product photos and descriptions accurate. Natural products may vary slightly in colour or weight.');

-- Full privacy policy (replaces the two-line version)
UPDATE pages SET body = 'Your privacy matters to us. This policy explains what information we collect, why we collect it, and how we protect it.

What we collect
- Your name, mobile number and delivery address — so we can process and deliver your order.
- Your email address (optional) — for order updates if you choose to provide it.
- Payment references such as your mobile banking number and transaction ID — only to verify your payment.

How we use it
- To confirm, pack and deliver your order, and to contact you about it when needed.
- To provide customer support and handle returns or refunds.
- We never sell, rent or share your personal information with any third party for marketing.

Cookies
This website stores small pieces of data (such as your cart and wishlist) in your own browser so the shop works properly. We do not use them to track you across other websites.

Data security
Your information is stored securely and is only accessible to our team members who need it to serve your order.

Your rights
You may ask us at any time what information we hold about you, or ask us to delete it. Contact us through the Contact page or WhatsApp.

Changes to this policy
We may update this policy from time to time. The current version will always be available on this page.' WHERE slug = 'privacy';

UPDATE pages SET body = 'If you receive a defective, damaged or wrong product, let us know within 24 hours of delivery with a photo if possible — after verification we will send a replacement or refund the full amount.

Conditions
- The product must be unused and in its original packaging.
- Used products, or products damaged by the customer, cannot be returned.
- For food items, please check the product at the time of delivery whenever possible.

Refunds
Refunds are sent to the same mobile banking number you paid from, within 3–5 working days after we receive and verify the returned product. For cash on delivery orders, the refund is sent to your bKash / Nagad number.' WHERE slug = 'refund';

UPDATE pages SET body = 'Inside Dhaka, delivery is charged at the applicable rate shown at checkout; outside Dhaka, orders are sent via courier at the applicable rate.

Delivery is completely free on orders above the amount shown on the homepage announcement (when a free-delivery offer is active). Inside Dhaka, delivery usually takes 24–48 hours; outside Dhaka, 3–5 working days depending on the courier.

After ordering, our team may call to confirm your address. Please keep your phone reachable so the courier can deliver smoothly.' WHERE slug = 'delivery';

-- Correct category images (Tea & Drinks showed olive oil, Rice & Grains showed spices, Atta showed mustard oil)
UPDATE categories SET image = '/img/demo/cat-tea.jpg' WHERE id = 'beverage';
UPDATE categories SET image = '/img/demo/cat-rice.jpg' WHERE id = 'rice';
UPDATE categories SET image = '/img/demo/cat-flour.jpg' WHERE id = 'flours';
UPDATE categories SET image = '/img/demo/cat-pickle.jpg' WHERE id = 'pickle';
UPDATE categories SET image = '/img/demo/p-mustard-oil.jpg' WHERE id = 'oil-ghee';

-- Correct product galleries (wrong second images removed; distinct photos for lychee honey & medjool dates)
UPDATE products SET images = '["/img/demo/p-honey.jpg","/img/demo/p-honey-light.jpg"]' WHERE id = 'p-black-seed-honey';
UPDATE products SET images = '["/img/demo/p-honey-nuts.jpg"]' WHERE id = 'p-honey-nuts';
UPDATE products SET images = '["/img/demo/p-spice.jpg"]' WHERE id = 'p-shahi-masala';
UPDATE products SET images = '["/img/demo/p-honey-light.jpg"]' WHERE id = 'p-lychee-honey';
UPDATE products SET images = '["/img/demo/p-dates-box.jpg"]' WHERE id = 'p-medjool-dates';

-- Second hero slide (distinct from the side offer banner)
INSERT OR IGNORE INTO settings (key, value) VALUES ('hero_image_2', '/img/demo/hero-banner-2.jpg');
INSERT OR IGNORE INTO settings (key, value) VALUES ('popup_enabled', '0');
INSERT OR IGNORE INTO settings (key, value) VALUES ('popup_link', '/category?c=offer');
