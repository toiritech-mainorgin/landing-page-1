-- Support tickets: topic dropdown (General Support / Technical Issue / Order Issue / Payment Issue)
ALTER TABLE support_tickets ADD COLUMN topic TEXT NOT NULL DEFAULT 'General Support';
