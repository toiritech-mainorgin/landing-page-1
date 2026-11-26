-- 0006: Testimonials — reviewer profession (role) + the demo set completed to 9,
-- matching the reference shop's testimonial slider (text, stars, photo/name/profession).
ALTER TABLE reviews ADD COLUMN role TEXT NOT NULL DEFAULT '';

-- Professions for the existing demo reviews
UPDATE reviews SET role = 'Service Holder' WHERE name = 'Ariful Islam';
UPDATE reviews SET role = 'Housewife' WHERE name = 'Sharmin Akter';
UPDATE reviews SET role = 'Businessman' WHERE name = 'Rafikul Islam';
UPDATE reviews SET role = 'Teacher' WHERE name = 'Nusrat Jahan';
UPDATE reviews SET role = 'Banker' WHERE name = 'Kamrul Hasan';

-- Four more demo testimonials (9 in total, like the reference)
INSERT OR IGNORE INTO reviews (name, text, rating, active, sort_order, role) VALUES
('Farhana Rahman', 'The ghee tastes just like homemade. Delivery was quick and the packaging was done with great care.', 5, 1, 6, 'Doctor'),
('Hasan Mahmud', 'Ordered dates for my family. Premium quality — every single piece was fresh, soft and naturally sweet.', 5, 1, 7, 'Freelancer'),
('Sabbir Rahman', 'As a student I look for healthy snacks within budget. The honey nuts are perfect for my hostel life.', 5, 1, 8, 'Student'),
('Mehedi Hasan', 'I ordered in bulk for my small shop. Genuine products at a fair price — my customers are happy too.', 4, 1, 9, 'Shop Owner');
