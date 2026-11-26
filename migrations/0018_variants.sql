-- Product variants: free-form named option groups, e.g. [{"name":"Size","values":["S","M","L"]}]
-- sizes/colors columns stay as the derived Size/Color shortcut (see parseProductInput / pubProduct).
ALTER TABLE products ADD COLUMN variants TEXT NOT NULL DEFAULT '[]';
