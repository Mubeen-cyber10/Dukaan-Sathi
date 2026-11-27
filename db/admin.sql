CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price BETWEEN 0 AND 50000),
  staff_limit INTEGER NOT NULL CHECK (staff_limit BETWEEN 1 AND 50)
);

CREATE TABLE IF NOT EXISTS shop_subscriptions (
  shop_id INTEGER PRIMARY KEY REFERENCES shops(id),
  plan_id TEXT NOT NULL REFERENCES plans(id)
);

CREATE TABLE IF NOT EXISTS disputes (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops(id),
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('Shop listing', 'Order issue', 'Khata concern', 'Other')),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Under Review', 'Resolved')),
  resolution TEXT NOT NULL DEFAULT '',
  resolved_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS disputes_shop ON disputes(shop_id, id);
