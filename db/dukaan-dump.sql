CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin')),
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Active', 'Rejected', 'Suspended')),
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE shops (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
  name TEXT NOT NULL COLLATE NOCASE,
  category TEXT NOT NULL,
  city TEXT NOT NULL COLLATE NOCASE,
  address TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  public_phone TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Active', 'Rejected', 'Suspended')),
  reject_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (name, city)
);

CREATE INDEX shops_status ON shops(status);

CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (shop_id, id)
);

CREATE TABLE khata_entries (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops(id),
  customer_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('credit', 'payment')),
  amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount BETWEEN 1 AND 500000),
  note TEXT NOT NULL DEFAULT '',
  recorded_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (shop_id, customer_id) REFERENCES customers(shop_id, id)
);

CREATE INDEX khata_customer ON khata_entries(shop_id, customer_id, id);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY,
  ts TEXT NOT NULL,
  actor_id INTEGER REFERENCES users(id),
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);

CREATE TRIGGER khata_no_update BEFORE UPDATE ON khata_entries
BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER khata_no_delete BEFORE DELETE ON khata_entries
BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'append-only'); END;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0 CHECK (revoked IN (0, 1))
);
CREATE INDEX IF NOT EXISTS auth_sessions_user ON auth_sessions(user_id);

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

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (typeof(price) = 'integer' AND price BETWEEN 1 AND 500000),
  stock INTEGER NOT NULL CHECK (typeof(stock) = 'integer' AND stock BETWEEN 0 AND 1000000),
  min_stock INTEGER NOT NULL DEFAULT 5 CHECK (typeof(min_stock) = 'integer' AND min_stock BETWEEN 0 AND 1000000),
  expires_on TEXT,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (shop_id, id)
);
CREATE INDEX IF NOT EXISTS products_shop ON products(shop_id, archived);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops(id),
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Placed' CHECK (status IN ('Placed', 'Confirmed', 'Packed', 'Out for delivery', 'Delivered', 'Cancelled')),
  total INTEGER NOT NULL CHECK (typeof(total) = 'integer' AND total BETWEEN 1 AND 50000000),
  receipt TEXT NOT NULL UNIQUE,
  request_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (shop_id, request_id),
  UNIQUE (shop_id, id)
);
CREATE INDEX IF NOT EXISTS orders_shop ON orders(shop_id, id);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL,
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 100),
  unit_price INTEGER NOT NULL CHECK (typeof(unit_price) = 'integer' AND unit_price BETWEEN 1 AND 500000),
  FOREIGN KEY (shop_id, order_id) REFERENCES orders(shop_id, id),
  FOREIGN KEY (shop_id, product_id) REFERENCES products(shop_id, id),
  UNIQUE (order_id, product_id)
);

BEGIN TRANSACTION;
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (1, 'Sara Khan', 'admin@dukaansaathi.pk', '03119876543', '$2b$12$5faayQaRkonp1izBZ5RVfeNO0iGUdOpTzWPwocsoao5Ezfu426dq.', 'admin', 'Active', 0, NULL, '2026-11-27T11:14:24.003Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (2, 'Hamza Ali', 'shopowner@dukaansaathi.pk', '03001234560', '$2b$12$j/0HKFNx0UEjuWq.JntzF.MotEJ7KFDrlZajT5ktWfFNF2qjS28VS', 'owner', 'Active', 0, NULL, '2026-11-27T11:14:24.229Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (3, 'Bilal Ahmed', 'bilal@dukaansaathi.pk', '03001234561', '$2b$12$zBU5AuxBunP/IdB5n1LZ8u1QjrM12JHbfzNb8xanKssB.EzgHVqWC', 'owner', 'Active', 0, NULL, '2026-11-27T11:14:24.453Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (4, 'Farah Noor', 'farah@dukaansaathi.pk', '03001234562', '$2b$12$n4QYTGPvKsX1t.MKzfS.6OgNfSf3sXRAGJkunBo4YtVDvDV3TItzC', 'owner', 'Active', 0, NULL, '2026-11-27T11:14:24.679Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (5, 'Ali Tariq', 'ali@dukaansaathi.pk', '03001234563', '$2b$12$bkopJPmSmumXMYaFju6KY.2ILGITdxm9kKVSLr2uG5m5lJs5UfNB6', 'owner', 'Pending', 0, NULL, '2026-11-27T11:14:24.907Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (6, 'Fatima Shah', 'fatima@dukaansaathi.pk', '03001234564', '$2b$12$LsziOLO8qun2ymZEv8oUZOZxQdoQyGU5EBxuk8aqPtrM7XuY/eCPG', 'owner', 'Active', 0, NULL, '2026-11-27T11:14:25.125Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (7, 'Omar Khan', 'omar@dukaansaathi.pk', '03001234565', '$2b$12$EWhfQPfPkzAfjcbtfZvnduuErT.hQKxD25pMDJu6vsnvsIWqWt/hy', 'owner', 'Rejected', 0, NULL, '2026-11-27T11:14:25.340Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (8, 'Hina Aziz', 'hina@dukaansaathi.pk', '03001234566', '$2b$12$fVVstwUj2icTSNYdTFqYNeqfzVXUw01NL4DBjt0a7AeizIaTkwe36', 'owner', 'Suspended', 0, NULL, '2026-11-27T11:14:25.560Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (9, 'Tariq Noor', 'tariq@dukaansaathi.pk', '03001234567', '$2b$12$Jwgsk.9Q1NOcu2jlfJlgguNVxu.WbmMPyVcctSiP9wNHcf.RLmcjy', 'owner', 'Pending', 0, NULL, '2026-11-27T11:14:25.780Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (1, 2, 'Bismillah General Store', 'General Store', 'Multan', 'Shop 1, Main Bazaar', 'Local shop serving Multan.', NULL, 'Active', NULL, '2026-11-27T11:14:24.229Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (2, 3, 'Al-Madina Mart', 'General Store', 'Lahore', 'Shop 2, Main Bazaar', 'Local shop serving Lahore.', NULL, 'Active', NULL, '2026-11-27T11:14:24.453Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (3, 4, 'Safa Textiles', 'Clothing', 'Lahore', 'Shop 3, Main Bazaar', 'Local shop serving Lahore.', NULL, 'Active', NULL, '2026-11-27T11:14:24.679Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (4, 5, 'Iqbal Electronics', 'Electronics', 'Karachi', 'Shop 4, Main Bazaar', 'Local shop serving Karachi.', NULL, 'Pending', NULL, '2026-11-27T11:14:24.907Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (5, 6, 'Mehran Bakery', 'Food & Bakery', 'Karachi', 'Shop 5, Main Bazaar', 'Local shop serving Karachi.', NULL, 'Active', NULL, '2026-11-27T11:14:25.125Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (6, 7, 'Pindi Hardware', 'Hardware', 'Rawalpindi', 'Shop 6, Main Bazaar', 'Local shop serving Rawalpindi.', NULL, 'Rejected', 'Application incomplete.', '2026-11-27T11:14:25.340Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (7, 8, 'City Pharmacy', 'Pharmacy', 'Islamabad', 'Shop 7, Main Bazaar', 'Local shop serving Islamabad.', NULL, 'Suspended', NULL, '2026-11-27T11:14:25.560Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (8, 9, 'Chenab Market', 'General Store', 'Faisalabad', 'Shop 8, Main Bazaar', 'Local shop serving Faisalabad.', NULL, 'Pending', NULL, '2026-11-27T11:14:25.780Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (1, 1, 'Ahmed Raza', '03001234545', '2026-11-27T11:14:24.229Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (2, 1, 'Ayesha Malik', '03001234546', '2026-11-27T11:14:24.229Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (3, 1, 'Usman Khan', '03001234547', '2026-11-27T11:14:24.229Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (4, 1, 'Zainab Bibi', '03001234548', '2026-11-27T11:14:24.230Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (5, 1, 'Bilal Tariq', '03001234549', '2026-11-27T11:14:24.230Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (6, 1, 'Sadia Noor', '03001234550', '2026-11-27T11:14:24.230Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (7, 1, 'Nadeem Iqbal', '03001234551', '2026-11-27T11:14:24.230Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (8, 1, 'Hassan Ali', '03001234552', '2026-11-27T11:14:24.230Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (9, 2, 'Amna Sheikh', '03001234545', '2026-11-27T11:14:24.453Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (10, 2, 'Haris Riaz', '03001234546', '2026-11-27T11:14:24.453Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (11, 2, 'Mariam Abbas', '03001234547', '2026-11-27T11:14:24.453Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (12, 2, 'Sami Ullah', '03001234548', '2026-11-27T11:14:24.454Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (1, 1, 1, 'credit', 450, 'Store purchase', 2, '2026-11-24T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (2, 1, 1, 'credit', 530, 'Store purchase', 2, '2026-11-25T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (3, 1, 1, 'payment', 250, 'Cash received', 2, '2026-11-26T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (4, 1, 2, 'credit', 585, 'Store purchase', 2, '2026-11-23T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (5, 1, 2, 'credit', 665, 'Store purchase', 2, '2026-11-24T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (6, 1, 2, 'payment', 250, 'Cash received', 2, '2026-11-25T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (7, 1, 2, 'credit', 825, 'Store purchase', 2, '2026-11-26T11:14:24.229Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (8, 1, 3, 'credit', 720, 'Store purchase', 2, '2026-11-22T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (9, 1, 3, 'credit', 800, 'Store purchase', 2, '2026-11-23T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (10, 1, 3, 'payment', 250, 'Cash received', 2, '2026-11-24T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (11, 1, 3, 'credit', 960, 'Store purchase', 2, '2026-11-25T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (12, 1, 3, 'credit', 1040, 'Store purchase', 2, '2026-11-26T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (13, 1, 4, 'credit', 855, 'Store purchase', 2, '2026-11-24T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (14, 1, 4, 'credit', 935, 'Store purchase', 2, '2026-11-25T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (15, 1, 4, 'payment', 250, 'Cash received', 2, '2026-11-26T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (16, 1, 5, 'credit', 990, 'Store purchase', 2, '2026-11-23T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (17, 1, 5, 'credit', 1070, 'Store purchase', 2, '2026-11-24T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (18, 1, 5, 'payment', 250, 'Cash received', 2, '2026-11-25T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (19, 1, 5, 'credit', 1230, 'Store purchase', 2, '2026-11-26T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (20, 1, 6, 'credit', 1125, 'Store purchase', 2, '2026-11-22T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (21, 1, 6, 'credit', 1205, 'Store purchase', 2, '2026-11-23T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (22, 1, 6, 'payment', 250, 'Cash received', 2, '2026-11-24T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (23, 1, 6, 'credit', 1365, 'Store purchase', 2, '2026-11-25T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (24, 1, 6, 'credit', 1445, 'Store purchase', 2, '2026-11-26T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (25, 1, 7, 'credit', 1260, 'Store purchase', 2, '2026-11-24T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (26, 1, 7, 'credit', 1340, 'Store purchase', 2, '2026-11-25T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (27, 1, 7, 'payment', 250, 'Cash received', 2, '2026-11-26T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (28, 1, 8, 'credit', 1395, 'Store purchase', 2, '2026-11-23T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (29, 1, 8, 'credit', 1475, 'Store purchase', 2, '2026-11-24T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (30, 1, 8, 'payment', 250, 'Cash received', 2, '2026-11-25T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (31, 1, 8, 'credit', 1635, 'Store purchase', 2, '2026-11-26T11:14:24.230Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (32, 2, 9, 'credit', 450, 'Store purchase', 3, '2026-11-24T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (33, 2, 9, 'credit', 530, 'Store purchase', 3, '2026-11-25T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (34, 2, 9, 'payment', 250, 'Cash received', 3, '2026-11-26T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (35, 2, 10, 'credit', 585, 'Store purchase', 3, '2026-11-23T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (36, 2, 10, 'credit', 665, 'Store purchase', 3, '2026-11-24T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (37, 2, 10, 'payment', 250, 'Cash received', 3, '2026-11-25T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (38, 2, 10, 'credit', 825, 'Store purchase', 3, '2026-11-26T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (39, 2, 11, 'credit', 720, 'Store purchase', 3, '2026-11-22T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (40, 2, 11, 'credit', 800, 'Store purchase', 3, '2026-11-23T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (41, 2, 11, 'payment', 250, 'Cash received', 3, '2026-11-24T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (42, 2, 11, 'credit', 960, 'Store purchase', 3, '2026-11-25T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (43, 2, 11, 'credit', 1040, 'Store purchase', 3, '2026-11-26T11:14:24.453Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (44, 2, 12, 'credit', 855, 'Store purchase', 3, '2026-11-24T11:14:24.454Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (45, 2, 12, 'credit', 935, 'Store purchase', 3, '2026-11-25T11:14:24.454Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (46, 2, 12, 'payment', 250, 'Cash received', 3, '2026-11-26T11:14:24.454Z');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (1, '2026-11-27T11:14:24.005Z', NULL, 'system', 'SEED_USER', 'user:1', '', '0000000000000000000000000000000000000000000000000000000000000000', '4874ae70e1ba77aaa08dd8ac651d5c24a26feeb8832ef4d16134e115f65e9b0e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (2, '2026-11-27T11:14:24.229Z', NULL, 'system', 'SEED_SHOP', 'shop:1', 'Active', '4874ae70e1ba77aaa08dd8ac651d5c24a26feeb8832ef4d16134e115f65e9b0e', '1ab3e488de368290909959e61b97686cc0b68df99365e986d6d948117d47a97a');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (3, '2026-11-27T11:14:24.229Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:1', '', '1ab3e488de368290909959e61b97686cc0b68df99365e986d6d948117d47a97a', 'cfb655d17556147fa57eb3305c57a2c963af4e61ea05296d110868b7fa75a31e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (4, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:1', 'credit:450', 'cfb655d17556147fa57eb3305c57a2c963af4e61ea05296d110868b7fa75a31e', 'eb371207705d53d966f92025c23220298c6e7accf341adb52f225458e9c4aeb2');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (5, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:2', 'credit:530', 'eb371207705d53d966f92025c23220298c6e7accf341adb52f225458e9c4aeb2', '7eb1e4f42b47aea0a766b2c56014eca25d845c550398d2ea7ac994b9403c02a7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (6, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:3', 'payment:250', '7eb1e4f42b47aea0a766b2c56014eca25d845c550398d2ea7ac994b9403c02a7', '1850632ba54f669ca14f43a8cc381fc94f2d83936479559f8d3b283218becac9');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (7, '2026-11-27T11:14:24.229Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:2', '', '1850632ba54f669ca14f43a8cc381fc94f2d83936479559f8d3b283218becac9', '92c2f979f6605267b6e9d2eb85b5c71743bda83ba3ffa224eb06646749529ab4');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (8, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:4', 'credit:585', '92c2f979f6605267b6e9d2eb85b5c71743bda83ba3ffa224eb06646749529ab4', 'b3f715ff9ba5d08dd898da6e7a59fce5721208ada7ee7bd47a60d4407b3480d7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (9, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:5', 'credit:665', 'b3f715ff9ba5d08dd898da6e7a59fce5721208ada7ee7bd47a60d4407b3480d7', '720e3e1b48e0cf9b8d5837383cd8d92a88bd92051e27ba05250c5aee60c0e44d');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (10, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:6', 'payment:250', '720e3e1b48e0cf9b8d5837383cd8d92a88bd92051e27ba05250c5aee60c0e44d', '1190961384fded4ec1cf80715dacff5567596a78d504d8a61355dcfc168e817e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (11, '2026-11-27T11:14:24.229Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:7', 'credit:825', '1190961384fded4ec1cf80715dacff5567596a78d504d8a61355dcfc168e817e', '65a996d62e004a985e6969ee1ed42e81a07349afb88d6c79d637ac1dd2722b9a');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (12, '2026-11-27T11:14:24.230Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:3', '', '65a996d62e004a985e6969ee1ed42e81a07349afb88d6c79d637ac1dd2722b9a', 'c932170a85961a4c0479d0a59c4b4e69280faac512b0c4c12a3f7805056df417');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (13, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:8', 'credit:720', 'c932170a85961a4c0479d0a59c4b4e69280faac512b0c4c12a3f7805056df417', '47ef923161e8122789941f4f6332f66a15715577e7ce074c6dc0d0b826914d38');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (14, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:9', 'credit:800', '47ef923161e8122789941f4f6332f66a15715577e7ce074c6dc0d0b826914d38', '829c26615759ac2a164b1a6ddf70116e3a93eb0840749a5d65368c0d585c3c31');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (15, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:10', 'payment:250', '829c26615759ac2a164b1a6ddf70116e3a93eb0840749a5d65368c0d585c3c31', '60dbbf0537094b90dab826d2fcb688cb9e960cd49c7d0eb720ab7ee122ad3c85');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (16, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:11', 'credit:960', '60dbbf0537094b90dab826d2fcb688cb9e960cd49c7d0eb720ab7ee122ad3c85', 'd1a53d8c4fdb80a9c940705c3cfa71b292707226e583b17fcd48bccbe21cec9b');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (17, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:12', 'credit:1040', 'd1a53d8c4fdb80a9c940705c3cfa71b292707226e583b17fcd48bccbe21cec9b', '6c793526c61d58029c02605c6fedbe577bf031493701b1f050cec99e66f574e8');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (18, '2026-11-27T11:14:24.230Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:4', '', '6c793526c61d58029c02605c6fedbe577bf031493701b1f050cec99e66f574e8', '08e0be3058fdd97fb0e6b0ee9b1bd89b90c0e7a35edac78edb5c959db4744c63');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (19, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:13', 'credit:855', '08e0be3058fdd97fb0e6b0ee9b1bd89b90c0e7a35edac78edb5c959db4744c63', '930696ec0b15170decd09265f814d40ff4b42614574ab622abe4c837a662e1e0');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (20, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:14', 'credit:935', '930696ec0b15170decd09265f814d40ff4b42614574ab622abe4c837a662e1e0', '6f6a42313571fbd8c8cb7cf396905203c1ae979ddbfda3e02fca47ac4c635e22');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (21, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:15', 'payment:250', '6f6a42313571fbd8c8cb7cf396905203c1ae979ddbfda3e02fca47ac4c635e22', 'b62a88612546f073cfe3bf072347cfdfbafce628f155177901393569f0f944e0');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (22, '2026-11-27T11:14:24.230Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:5', '', 'b62a88612546f073cfe3bf072347cfdfbafce628f155177901393569f0f944e0', 'f4315aa2ac595013a4d37089ff91375426519bb735032d6708d20115e4e63871');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (23, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:16', 'credit:990', 'f4315aa2ac595013a4d37089ff91375426519bb735032d6708d20115e4e63871', '5b79f9754c89aab4b6e6eaffd9e87730ae6c55f0b9dd939a7ab70d181942a38f');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (24, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:17', 'credit:1070', '5b79f9754c89aab4b6e6eaffd9e87730ae6c55f0b9dd939a7ab70d181942a38f', '42d3f17cc1b7280b9fdabd19475052f5ada913de6520a930dfd44659d823b70b');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (25, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:18', 'payment:250', '42d3f17cc1b7280b9fdabd19475052f5ada913de6520a930dfd44659d823b70b', 'dc035919477aaf262ce3ea043e7babb40102a6ed46fc80b0d1bfaaae7abe771d');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (26, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:19', 'credit:1230', 'dc035919477aaf262ce3ea043e7babb40102a6ed46fc80b0d1bfaaae7abe771d', '4887c658aa91a109c419c6f77dc8aaffc860930e0c32f6d1ecfe1e9a50c267d2');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (27, '2026-11-27T11:14:24.230Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:6', '', '4887c658aa91a109c419c6f77dc8aaffc860930e0c32f6d1ecfe1e9a50c267d2', '337c523d54f9d56802e620ef565da58d8fab219dfc10ba808b5913b1f5d743a2');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (28, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:20', 'credit:1125', '337c523d54f9d56802e620ef565da58d8fab219dfc10ba808b5913b1f5d743a2', '95d14f223caeb64585e494e8bf0cdc98c93b7144997592f0b50c54e016a311d8');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (29, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:21', 'credit:1205', '95d14f223caeb64585e494e8bf0cdc98c93b7144997592f0b50c54e016a311d8', '4dc450d1c3e262285a59134a95996ac647079604a42ec7aeb25a64eb8242c0e7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (30, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:22', 'payment:250', '4dc450d1c3e262285a59134a95996ac647079604a42ec7aeb25a64eb8242c0e7', '889c6db6ce88e5cd125dc7f117bd660b27897e2fc4acc4873a0d6b8408c4f99c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (31, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:23', 'credit:1365', '889c6db6ce88e5cd125dc7f117bd660b27897e2fc4acc4873a0d6b8408c4f99c', 'd1b9d928d68286f832448ea2f9f1a44793a2c592a91d99b45f9aaa4c4bb3ce7c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (32, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:24', 'credit:1445', 'd1b9d928d68286f832448ea2f9f1a44793a2c592a91d99b45f9aaa4c4bb3ce7c', '6e4c22c1a62684a63e87375fcec73bd3cda5ba33b5a598a69420dc00d1d3210a');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (33, '2026-11-27T11:14:24.230Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:7', '', '6e4c22c1a62684a63e87375fcec73bd3cda5ba33b5a598a69420dc00d1d3210a', '4f38df7499eb0be055c2e93e4787e8cb1bfcf7e9e639d2f322637610ca3a3042');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (34, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:25', 'credit:1260', '4f38df7499eb0be055c2e93e4787e8cb1bfcf7e9e639d2f322637610ca3a3042', 'ad85693bdd1e2539798f65ba4c21c908a4ee50dc3929fd3aece75731d6808d73');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (35, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:26', 'credit:1340', 'ad85693bdd1e2539798f65ba4c21c908a4ee50dc3929fd3aece75731d6808d73', '89929d39b445c12dbb4c216dada6f0ff7d896ca7e438a95a9ebab7383709d7fb');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (36, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:27', 'payment:250', '89929d39b445c12dbb4c216dada6f0ff7d896ca7e438a95a9ebab7383709d7fb', 'e6597d9e23e6543c4b7bb20129c9c9945b1ae45d408099a1618bbd56e70616a4');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (37, '2026-11-27T11:14:24.230Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:8', '', 'e6597d9e23e6543c4b7bb20129c9c9945b1ae45d408099a1618bbd56e70616a4', '1b8addf836c09498f34a571aa6f2bc71884ab1eb753b3fd70189c597cf84f179');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (38, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:28', 'credit:1395', '1b8addf836c09498f34a571aa6f2bc71884ab1eb753b3fd70189c597cf84f179', '8990751407874796f639c91554ede8e304f8cb505cb26a76cd3091be0b6fb9cf');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (39, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:29', 'credit:1475', '8990751407874796f639c91554ede8e304f8cb505cb26a76cd3091be0b6fb9cf', 'd7fb97983ca49374caba4923f9cb2bce4d8dcbc9b1517c25ec82299472672d5e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (40, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:30', 'payment:250', 'd7fb97983ca49374caba4923f9cb2bce4d8dcbc9b1517c25ec82299472672d5e', '1488464da339b7534352fef6c7a33b708dcfaa0adf747ed9dbf3af4ecce7bab2');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (41, '2026-11-27T11:14:24.230Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:31', 'credit:1635', '1488464da339b7534352fef6c7a33b708dcfaa0adf747ed9dbf3af4ecce7bab2', 'ae5f1c58882773d9dd1aa273b416f93b1574551a8343f0b190102f29fccc54fd');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (42, '2026-11-27T11:14:24.453Z', NULL, 'system', 'SEED_SHOP', 'shop:2', 'Active', 'ae5f1c58882773d9dd1aa273b416f93b1574551a8343f0b190102f29fccc54fd', '49a51d55741e57f926688e53442888b2d3b5ee8c6e267384d09a59e62c76abe9');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (43, '2026-11-27T11:14:24.453Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:9', '', '49a51d55741e57f926688e53442888b2d3b5ee8c6e267384d09a59e62c76abe9', 'c2d13e83c008b02b70fe913e3159494b70e0648fd96142eb812d79029e03b10c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (44, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:32', 'credit:450', 'c2d13e83c008b02b70fe913e3159494b70e0648fd96142eb812d79029e03b10c', '484e385a0d927de85d80ca1476d7cb50b6446a5fa8b779539cf25b7868d00743');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (45, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:33', 'credit:530', '484e385a0d927de85d80ca1476d7cb50b6446a5fa8b779539cf25b7868d00743', '84650cb912979eb194eb3b0d9ba60ec304fd786c89bec9d756b7cc8c9cbd9495');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (46, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:34', 'payment:250', '84650cb912979eb194eb3b0d9ba60ec304fd786c89bec9d756b7cc8c9cbd9495', 'f64d681969236c7b3211ffff24dd2bec65c70abb352cb241902eb399862fbcd1');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (47, '2026-11-27T11:14:24.453Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:10', '', 'f64d681969236c7b3211ffff24dd2bec65c70abb352cb241902eb399862fbcd1', '844692bf677ed2ee7ca88d1ea325972b3d2a082cb75553dab97747623a246d23');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (48, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:35', 'credit:585', '844692bf677ed2ee7ca88d1ea325972b3d2a082cb75553dab97747623a246d23', '46f4d4415aa1c59a17ab399e55f42e316474d381472c9f934298c87a2386e5f6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (49, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:36', 'credit:665', '46f4d4415aa1c59a17ab399e55f42e316474d381472c9f934298c87a2386e5f6', 'c7d98daa0f4797c20e3fc57a9231ef89b70056c563ca7ae9454ce291b34c487d');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (50, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:37', 'payment:250', 'c7d98daa0f4797c20e3fc57a9231ef89b70056c563ca7ae9454ce291b34c487d', '8a546c39b7f7cd6b6320b3daba24dfeadf0e774b24ffa925988b91b5bf244020');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (51, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:38', 'credit:825', '8a546c39b7f7cd6b6320b3daba24dfeadf0e774b24ffa925988b91b5bf244020', '6984b839944ffca6e1a6f2e93ace1360d90cdd218b38dcc2e9cae764de90a2a2');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (52, '2026-11-27T11:14:24.453Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:11', '', '6984b839944ffca6e1a6f2e93ace1360d90cdd218b38dcc2e9cae764de90a2a2', '3c8051720774991cbf5a0ee9bcc9e9141223063f485aa6aff4ea4066d6a80b75');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (53, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:39', 'credit:720', '3c8051720774991cbf5a0ee9bcc9e9141223063f485aa6aff4ea4066d6a80b75', '3b0b0da24a857a6c49197443d3826b9674ba894f6478bf672437dfb6a91a7b95');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (54, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:40', 'credit:800', '3b0b0da24a857a6c49197443d3826b9674ba894f6478bf672437dfb6a91a7b95', 'f09ca2f496268b6128aeafdc151e3b6954798dc532e366844d7aa182bd888d89');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (55, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:41', 'payment:250', 'f09ca2f496268b6128aeafdc151e3b6954798dc532e366844d7aa182bd888d89', '7097ce3ea5af120e76f7175f0f4e12863097d49ec14d20fadbb8839681549965');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (56, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:42', 'credit:960', '7097ce3ea5af120e76f7175f0f4e12863097d49ec14d20fadbb8839681549965', 'e4e0ee080e8e0ab3b1773d38c9125390b3da1fa149f040c2c3e301d308320949');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (57, '2026-11-27T11:14:24.453Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:43', 'credit:1040', 'e4e0ee080e8e0ab3b1773d38c9125390b3da1fa149f040c2c3e301d308320949', '9f28502dfcbba31a55d495d2b46e8082b6b6114ea2fd42f8b8b8f1128715d3d5');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (58, '2026-11-27T11:14:24.453Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:12', '', '9f28502dfcbba31a55d495d2b46e8082b6b6114ea2fd42f8b8b8f1128715d3d5', '616e4a02b089c718e27899d0e9d071bbd14e68845cd656255bec42ba4257d152');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (59, '2026-11-27T11:14:24.454Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:44', 'credit:855', '616e4a02b089c718e27899d0e9d071bbd14e68845cd656255bec42ba4257d152', 'ba1dfef969b5455cc1b3ff40d314dd726499e33a7e9c7194ce82c4a2a0616617');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (60, '2026-11-27T11:14:24.454Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:45', 'credit:935', 'ba1dfef969b5455cc1b3ff40d314dd726499e33a7e9c7194ce82c4a2a0616617', '47101fa3da37eea913bd1ae1d2560f25cc67f19c9885cec03cf0296bdbbc818e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (61, '2026-11-27T11:14:24.454Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:46', 'payment:250', '47101fa3da37eea913bd1ae1d2560f25cc67f19c9885cec03cf0296bdbbc818e', '37cf78547785b7a22efc9577fd206a173a8285b7eafbdc3a86b179e0efe4e0a6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (62, '2026-11-27T11:14:24.679Z', NULL, 'system', 'SEED_SHOP', 'shop:3', 'Active', '37cf78547785b7a22efc9577fd206a173a8285b7eafbdc3a86b179e0efe4e0a6', '828b8877ebf1b04afb524a26375c6199428dd0302513c90202793aae3159905a');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (63, '2026-11-27T11:14:24.907Z', NULL, 'system', 'SEED_SHOP', 'shop:4', 'Pending', '828b8877ebf1b04afb524a26375c6199428dd0302513c90202793aae3159905a', '418c7399bb25d0fdcd1cb3b105dcb57261bacb17a1e63c61875a42b0fcf41314');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (64, '2026-11-27T11:14:25.125Z', NULL, 'system', 'SEED_SHOP', 'shop:5', 'Active', '418c7399bb25d0fdcd1cb3b105dcb57261bacb17a1e63c61875a42b0fcf41314', 'e44fbb64fc98d1d7e9bdfa68b1f0042842627d08ff3bbac10a0b6dbe59d14979');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (65, '2026-11-27T11:14:25.340Z', NULL, 'system', 'SEED_SHOP', 'shop:6', 'Rejected', 'e44fbb64fc98d1d7e9bdfa68b1f0042842627d08ff3bbac10a0b6dbe59d14979', '56f8b08ae66a3ceec15229e744d3a6352aa5c61572b327b721a32434134a9c30');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (66, '2026-11-27T11:14:25.560Z', NULL, 'system', 'SEED_SHOP', 'shop:7', 'Suspended', '56f8b08ae66a3ceec15229e744d3a6352aa5c61572b327b721a32434134a9c30', 'eaa3688d6201289df836c09c78b142391b50a42933ad75813e6495df5568bbfa');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (67, '2026-11-27T11:14:25.780Z', NULL, 'system', 'SEED_SHOP', 'shop:8', 'Pending', 'eaa3688d6201289df836c09c78b142391b50a42933ad75813e6495df5568bbfa', '55cb015057ddb556ec124e37a880652556f4d05b129b0973b3b3a4f841f1c1a5');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (68, '2026-11-27T11:14:25.780Z', 2, 'owner', 'CATALOG_SEEDED', 'shop:1', '', '55cb015057ddb556ec124e37a880652556f4d05b129b0973b3b3a4f841f1c1a5', '9a60736d17af904039b052d2b92c5b8b7ccc8da1b2067015e294679657687938');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (69, '2026-11-27T11:14:25.780Z', 3, 'owner', 'CATALOG_SEEDED', 'shop:2', '', '9a60736d17af904039b052d2b92c5b8b7ccc8da1b2067015e294679657687938', '728bf316ea7f941dd2ae1c4907d809167d7a72c9ea627828d6c72b7cb6d9a0a9');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (70, '2026-11-27T11:14:25.780Z', 4, 'owner', 'CATALOG_SEEDED', 'shop:3', '', '728bf316ea7f941dd2ae1c4907d809167d7a72c9ea627828d6c72b7cb6d9a0a9', '60b24c48b969a96bb366313fc35f842016a79774efea4dc134e6a3e6274fa515');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (71, '2026-11-27T11:14:25.780Z', 6, 'owner', 'CATALOG_SEEDED', 'shop:5', '', '60b24c48b969a96bb366313fc35f842016a79774efea4dc134e6a3e6274fa515', '7b9c32a34488e50bfc873cfa1350927f40c72a01cecd6b5faae697668d6292b7');
INSERT INTO plans (id, name, price, staff_limit) VALUES ('free', 'Free Starter', 0, 1);
INSERT INTO plans (id, name, price, staff_limit) VALUES ('standard', 'Standard Dukaan', 1500, 3);
INSERT INTO plans (id, name, price, staff_limit) VALUES ('pro', 'Pro Merchant', 3500, 10);
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (1, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (2, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (3, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (4, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (5, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (6, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (7, 'free');
INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (8, 'free');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (1, 1, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (2, 1, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (3, 1, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (4, 1, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (5, 1, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (6, 2, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (7, 2, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (8, 2, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (9, 2, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (10, 2, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (11, 3, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (12, 3, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (13, 3, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (14, 3, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (15, 3, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (16, 5, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (17, 5, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (18, 5, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (19, 5, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (20, 5, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T11:14:25.780Z');
COMMIT;
