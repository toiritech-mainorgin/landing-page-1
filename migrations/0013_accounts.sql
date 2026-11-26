-- 0013: হিসাব মডিউল — হাতে লেখা আয়/খরচ এন্ট্রি (অর্ডারের আয় অটো হিসাব হয়)
CREATE TABLE IF NOT EXISTS accounts_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'expense',
  title TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  amount INTEGER NOT NULL DEFAULT 0,
  entry_date TEXT NOT NULL DEFAULT (date('now')),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
