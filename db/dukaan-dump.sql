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
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (1, 'Sara Khan', 'admin@dukaansaathi.pk', '03119876543', '$2b$12$SPyZ2nfnP1gh6iljOa4NN.rGflg0RS13RX0Ulu8Bfh71Rq5iH0wJy', 'admin', 'Active', 0, NULL, '2026-11-27T13:30:45.170Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (2, 'Hamza Ali', 'shopowner@dukaansaathi.pk', '03001234560', '$2b$12$IOmjaLa0RIkXVa6USjVGRejNxiSgkVEzk6WZqX/HfxEfUxH59p48S', 'owner', 'Active', 0, NULL, '2026-11-27T13:30:45.398Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (3, 'Bilal Ahmed', 'bilal@dukaansaathi.pk', '03001234561', '$2b$12$.LmeM077EbMAsVz0BL95OuVcTabsNMhtShJkg49Fs/PTAqfBO6Brq', 'owner', 'Active', 0, NULL, '2026-11-27T13:30:45.619Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (4, 'Farah Noor', 'farah@dukaansaathi.pk', '03001234562', '$2b$12$LXN8XhMoOuseZCUvg5qsa.yGdd90o0EJv4hs0B8KckILRkSsjSaA.', 'owner', 'Active', 0, NULL, '2026-11-27T13:30:45.845Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (5, 'Ali Tariq', 'ali@dukaansaathi.pk', '03001234563', '$2b$12$3phBjNVLulI8CMpiXd8HBeugyarccb1mZjHOdN/fv8x6szwIZR61G', 'owner', 'Pending', 0, NULL, '2026-11-27T13:30:46.061Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (6, 'Fatima Shah', 'fatima@dukaansaathi.pk', '03001234564', '$2b$12$nzWJ7Gqg3qXJepwQ9FyYJuaN4n9N8/6gRaNrLEDS33e8GW.ETpVVK', 'owner', 'Active', 0, NULL, '2026-11-27T13:30:46.277Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (7, 'Omar Khan', 'omar@dukaansaathi.pk', '03001234565', '$2b$12$uUXhfP7IaGk3c7d3drWh9enYxznPbo7md5cpZLSse0qvx6WVxBfOe', 'owner', 'Rejected', 0, NULL, '2026-11-27T13:30:46.495Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (8, 'Hina Aziz', 'hina@dukaansaathi.pk', '03001234566', '$2b$12$id28gGGE6P.dBOJOyYG6ue4yA419mjj3H.bIFtxTgqbIoR.M.I5NS', 'owner', 'Suspended', 0, NULL, '2026-11-27T13:30:46.712Z');
INSERT INTO users (id, name, email, phone, password_hash, role, status, failed_attempts, locked_until, created_at) VALUES (9, 'Tariq Noor', 'tariq@dukaansaathi.pk', '03001234567', '$2b$12$32gDzErO9ljBe8K/OPhgwegPp7geeykM69c2bLyyFzPJyBlffDQZG', 'owner', 'Pending', 0, NULL, '2026-11-27T13:30:46.935Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (1, 2, 'Bismillah General Store', 'General Store', 'Multan', 'Shop 1, Main Bazaar', 'Local shop serving Multan.', NULL, 'Active', NULL, '2026-11-27T13:30:45.398Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (2, 3, 'Al-Madina Mart', 'General Store', 'Lahore', 'Shop 2, Main Bazaar', 'Local shop serving Lahore.', NULL, 'Active', NULL, '2026-11-27T13:30:45.619Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (3, 4, 'Safa Textiles', 'Clothing', 'Lahore', 'Shop 3, Main Bazaar', 'Local shop serving Lahore.', NULL, 'Active', NULL, '2026-11-27T13:30:45.845Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (4, 5, 'Iqbal Electronics', 'Electronics', 'Karachi', 'Shop 4, Main Bazaar', 'Local shop serving Karachi.', NULL, 'Pending', NULL, '2026-11-27T13:30:46.061Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (5, 6, 'Mehran Bakery', 'Food & Bakery', 'Karachi', 'Shop 5, Main Bazaar', 'Local shop serving Karachi.', NULL, 'Active', NULL, '2026-11-27T13:30:46.277Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (6, 7, 'Pindi Hardware', 'Hardware', 'Rawalpindi', 'Shop 6, Main Bazaar', 'Local shop serving Rawalpindi.', NULL, 'Rejected', 'Application incomplete.', '2026-11-27T13:30:46.495Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (7, 8, 'City Pharmacy', 'Pharmacy', 'Islamabad', 'Shop 7, Main Bazaar', 'Local shop serving Islamabad.', NULL, 'Suspended', NULL, '2026-11-27T13:30:46.712Z');
INSERT INTO shops (id, owner_id, name, category, city, address, description, public_phone, status, reject_reason, created_at) VALUES (8, 9, 'Chenab Market', 'General Store', 'Faisalabad', 'Shop 8, Main Bazaar', 'Local shop serving Faisalabad.', NULL, 'Pending', NULL, '2026-11-27T13:30:46.935Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (1, 1, 'Ahmed Raza', '03001234545', '2026-11-27T13:30:45.398Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (2, 1, 'Ayesha Malik', '03001234546', '2026-11-27T13:30:45.398Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (3, 1, 'Usman Khan', '03001234547', '2026-11-27T13:30:45.399Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (4, 1, 'Zainab Bibi', '03001234548', '2026-11-27T13:30:45.399Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (5, 1, 'Bilal Tariq', '03001234549', '2026-11-27T13:30:45.399Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (6, 1, 'Sadia Noor', '03001234550', '2026-11-27T13:30:45.399Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (7, 1, 'Nadeem Iqbal', '03001234551', '2026-11-27T13:30:45.399Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (8, 1, 'Hassan Ali', '03001234552', '2026-11-27T13:30:45.399Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (9, 2, 'Amna Sheikh', '03001234545', '2026-11-27T13:30:45.619Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (10, 2, 'Haris Riaz', '03001234546', '2026-11-27T13:30:45.619Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (11, 2, 'Mariam Abbas', '03001234547', '2026-11-27T13:30:45.620Z');
INSERT INTO customers (id, shop_id, name, phone, created_at) VALUES (12, 2, 'Sami Ullah', '03001234548', '2026-11-27T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (1, 1, 1, 'credit', 450, 'Store purchase', 2, '2026-11-24T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (2, 1, 1, 'credit', 530, 'Store purchase', 2, '2026-11-25T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (3, 1, 1, 'payment', 250, 'Cash received', 2, '2026-11-26T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (4, 1, 2, 'credit', 585, 'Store purchase', 2, '2026-11-23T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (5, 1, 2, 'credit', 665, 'Store purchase', 2, '2026-11-24T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (6, 1, 2, 'payment', 250, 'Cash received', 2, '2026-11-25T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (7, 1, 2, 'credit', 825, 'Store purchase', 2, '2026-11-26T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (8, 1, 3, 'credit', 720, 'Store purchase', 2, '2026-11-22T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (9, 1, 3, 'credit', 800, 'Store purchase', 2, '2026-11-23T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (10, 1, 3, 'payment', 250, 'Cash received', 2, '2026-11-24T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (11, 1, 3, 'credit', 960, 'Store purchase', 2, '2026-11-25T13:30:45.398Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (12, 1, 3, 'credit', 1040, 'Store purchase', 2, '2026-11-26T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (13, 1, 4, 'credit', 855, 'Store purchase', 2, '2026-11-24T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (14, 1, 4, 'credit', 935, 'Store purchase', 2, '2026-11-25T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (15, 1, 4, 'payment', 250, 'Cash received', 2, '2026-11-26T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (16, 1, 5, 'credit', 990, 'Store purchase', 2, '2026-11-23T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (17, 1, 5, 'credit', 1070, 'Store purchase', 2, '2026-11-24T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (18, 1, 5, 'payment', 250, 'Cash received', 2, '2026-11-25T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (19, 1, 5, 'credit', 1230, 'Store purchase', 2, '2026-11-26T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (20, 1, 6, 'credit', 1125, 'Store purchase', 2, '2026-11-22T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (21, 1, 6, 'credit', 1205, 'Store purchase', 2, '2026-11-23T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (22, 1, 6, 'payment', 250, 'Cash received', 2, '2026-11-24T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (23, 1, 6, 'credit', 1365, 'Store purchase', 2, '2026-11-25T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (24, 1, 6, 'credit', 1445, 'Store purchase', 2, '2026-11-26T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (25, 1, 7, 'credit', 1260, 'Store purchase', 2, '2026-11-24T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (26, 1, 7, 'credit', 1340, 'Store purchase', 2, '2026-11-25T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (27, 1, 7, 'payment', 250, 'Cash received', 2, '2026-11-26T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (28, 1, 8, 'credit', 1395, 'Store purchase', 2, '2026-11-23T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (29, 1, 8, 'credit', 1475, 'Store purchase', 2, '2026-11-24T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (30, 1, 8, 'payment', 250, 'Cash received', 2, '2026-11-25T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (31, 1, 8, 'credit', 1635, 'Store purchase', 2, '2026-11-26T13:30:45.399Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (32, 2, 9, 'credit', 450, 'Store purchase', 3, '2026-11-24T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (33, 2, 9, 'credit', 530, 'Store purchase', 3, '2026-11-25T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (34, 2, 9, 'payment', 250, 'Cash received', 3, '2026-11-26T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (35, 2, 10, 'credit', 585, 'Store purchase', 3, '2026-11-23T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (36, 2, 10, 'credit', 665, 'Store purchase', 3, '2026-11-24T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (37, 2, 10, 'payment', 250, 'Cash received', 3, '2026-11-25T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (38, 2, 10, 'credit', 825, 'Store purchase', 3, '2026-11-26T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (39, 2, 11, 'credit', 720, 'Store purchase', 3, '2026-11-22T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (40, 2, 11, 'credit', 800, 'Store purchase', 3, '2026-11-23T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (41, 2, 11, 'payment', 250, 'Cash received', 3, '2026-11-24T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (42, 2, 11, 'credit', 960, 'Store purchase', 3, '2026-11-25T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (43, 2, 11, 'credit', 1040, 'Store purchase', 3, '2026-11-26T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (44, 2, 12, 'credit', 855, 'Store purchase', 3, '2026-11-24T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (45, 2, 12, 'credit', 935, 'Store purchase', 3, '2026-11-25T13:30:45.620Z');
INSERT INTO khata_entries (id, shop_id, customer_id, type, amount, note, recorded_by, created_at) VALUES (46, 2, 12, 'payment', 250, 'Cash received', 3, '2026-11-26T13:30:45.620Z');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (1, '2026-11-27T13:30:45.171Z', NULL, 'system', 'SEED_USER', 'user:1', '', '0000000000000000000000000000000000000000000000000000000000000000', 'e84f1b97ae175d5761d1c2cca1d9dfa32877435aa203fdf10c0024c5b0c73379');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (2, '2026-11-27T13:30:45.398Z', NULL, 'system', 'SEED_SHOP', 'shop:1', 'Active', 'e84f1b97ae175d5761d1c2cca1d9dfa32877435aa203fdf10c0024c5b0c73379', '6324ca25232d71bb39dce3852fca054d6f1d82f91a1f49665388c78c74bd451c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (3, '2026-11-27T13:30:45.398Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:1', '', '6324ca25232d71bb39dce3852fca054d6f1d82f91a1f49665388c78c74bd451c', '84f1848ccf07048b2300b8d23bda30c35e8dcfb4195eaa9804d14e9e2f2f73d0');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (4, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:1', 'credit:450', '84f1848ccf07048b2300b8d23bda30c35e8dcfb4195eaa9804d14e9e2f2f73d0', '008dc7c0f865270a13573ee32e52a6f960a7837b1b11f74320a9d7eaa09e5bd7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (5, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:2', 'credit:530', '008dc7c0f865270a13573ee32e52a6f960a7837b1b11f74320a9d7eaa09e5bd7', 'e7cdcf31373fa99cdb15e3e96e2f2e0ab9279c200fcca47ae38b384eb2641f0b');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (6, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:3', 'payment:250', 'e7cdcf31373fa99cdb15e3e96e2f2e0ab9279c200fcca47ae38b384eb2641f0b', '2228a17e998f3a89d95f943385c62253f6858df187588383bebcb7f60ecb3420');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (7, '2026-11-27T13:30:45.398Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:2', '', '2228a17e998f3a89d95f943385c62253f6858df187588383bebcb7f60ecb3420', '18ab46b7cc423f166a837a6cb5ea62da6470e705c8398241fa94fdd5034570fd');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (8, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:4', 'credit:585', '18ab46b7cc423f166a837a6cb5ea62da6470e705c8398241fa94fdd5034570fd', '596b1ba2ede4b50d9cbeb7b7e2b935867cf3ecf97698d313b35ad39b968d33f6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (9, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:5', 'credit:665', '596b1ba2ede4b50d9cbeb7b7e2b935867cf3ecf97698d313b35ad39b968d33f6', '2884336781822c86f050f2c314bf6325f4bdedc1d35d92961f6db04bf1da5768');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (10, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:6', 'payment:250', '2884336781822c86f050f2c314bf6325f4bdedc1d35d92961f6db04bf1da5768', '731b9034ffb4582baabbd3017410ae038f73830f8688608ea95989e642598e79');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (11, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:7', 'credit:825', '731b9034ffb4582baabbd3017410ae038f73830f8688608ea95989e642598e79', '5172d640d056443f110c243e4b17d3da430fc384a17cb8d01a8f9860839981e7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (12, '2026-11-27T13:30:45.398Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:3', '', '5172d640d056443f110c243e4b17d3da430fc384a17cb8d01a8f9860839981e7', 'd073136920dc31f50206c4fbec0c7c8332b8a7f58b22593783320ffa8597d00c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (13, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:8', 'credit:720', 'd073136920dc31f50206c4fbec0c7c8332b8a7f58b22593783320ffa8597d00c', 'e7da30d077a185a598c2bcc37f1cb08ddf75832b9eb7bb2d599329d5e12c4b12');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (14, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:9', 'credit:800', 'e7da30d077a185a598c2bcc37f1cb08ddf75832b9eb7bb2d599329d5e12c4b12', '55c4f1b2968a1fc670358d4116ce772bd209fb3785f464d55f2c7df247bee278');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (15, '2026-11-27T13:30:45.398Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:10', 'payment:250', '55c4f1b2968a1fc670358d4116ce772bd209fb3785f464d55f2c7df247bee278', '84e12f18e1b69ae3e3e76916899c86a39cc197f65db1aa17458b4f0bed9b1852');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (16, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:11', 'credit:960', '84e12f18e1b69ae3e3e76916899c86a39cc197f65db1aa17458b4f0bed9b1852', '48b3267ba326bf2cfa531c653a7083cd9cc6db862e57ebf002c0d2be0f96193c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (17, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:12', 'credit:1040', '48b3267ba326bf2cfa531c653a7083cd9cc6db862e57ebf002c0d2be0f96193c', 'fe017aec339dd8bacf236afe1cd99a6ba63b7a3dcd1c2d5606d49e7708cb1672');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (18, '2026-11-27T13:30:45.399Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:4', '', 'fe017aec339dd8bacf236afe1cd99a6ba63b7a3dcd1c2d5606d49e7708cb1672', '1bf1026a3feee3bdfbda47f1c923dac1bad2cd11371f6a1df034378bc36a3a85');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (19, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:13', 'credit:855', '1bf1026a3feee3bdfbda47f1c923dac1bad2cd11371f6a1df034378bc36a3a85', 'f14578da7f7b3b4f8ad39e71ed179f1c76c3295f535bff8e5bf6b1bab4fd0fab');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (20, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:14', 'credit:935', 'f14578da7f7b3b4f8ad39e71ed179f1c76c3295f535bff8e5bf6b1bab4fd0fab', '08319a834d10323d39ef459433f2597a278fdbf3c905358dc8c52951d5b63b53');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (21, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:15', 'payment:250', '08319a834d10323d39ef459433f2597a278fdbf3c905358dc8c52951d5b63b53', '7b6860b96bb773ce96bccc2a7ba869960c35e126dfe2f1b70ca11df30036c63e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (22, '2026-11-27T13:30:45.399Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:5', '', '7b6860b96bb773ce96bccc2a7ba869960c35e126dfe2f1b70ca11df30036c63e', 'e2fc8c67b6882823014c118413ae5918269dd185952e56956d5666f0ca4b63fd');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (23, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:16', 'credit:990', 'e2fc8c67b6882823014c118413ae5918269dd185952e56956d5666f0ca4b63fd', '9ab7fa371d5a585497801537c2e507d6b349b66b1cefcb3d8eef26cb7aba0c46');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (24, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:17', 'credit:1070', '9ab7fa371d5a585497801537c2e507d6b349b66b1cefcb3d8eef26cb7aba0c46', '81f44efb5b057a70e84bd372d5c69d1bf4c8a04b19f53d2df6c8506e52794cd8');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (25, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:18', 'payment:250', '81f44efb5b057a70e84bd372d5c69d1bf4c8a04b19f53d2df6c8506e52794cd8', '9f9977ae975a74b2456597dfefec44ecc33b2d6c9d4af409990f60db3d31bdf6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (26, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:19', 'credit:1230', '9f9977ae975a74b2456597dfefec44ecc33b2d6c9d4af409990f60db3d31bdf6', '36abb46dd847a5f6bcaff6528184f449f96c9a8326c45e5e49bb89b99230aec2');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (27, '2026-11-27T13:30:45.399Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:6', '', '36abb46dd847a5f6bcaff6528184f449f96c9a8326c45e5e49bb89b99230aec2', '3ebe326a78be5b2deab62791088a8f360f8e4e9434e8456adb22d8131c7c1336');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (28, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:20', 'credit:1125', '3ebe326a78be5b2deab62791088a8f360f8e4e9434e8456adb22d8131c7c1336', 'd3e7326a21e32a9995df071c544aff88160e05700dff03f18bb15dbe864f7549');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (29, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:21', 'credit:1205', 'd3e7326a21e32a9995df071c544aff88160e05700dff03f18bb15dbe864f7549', 'adb12a9b900d4a0a14b7417dfa46ea6f16a21d69edd3c7687da672cbc861ab26');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (30, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:22', 'payment:250', 'adb12a9b900d4a0a14b7417dfa46ea6f16a21d69edd3c7687da672cbc861ab26', 'a80413fd5941ee4420c499c6228ef9babf770c374b2688b5fbc7c0feefde7746');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (31, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:23', 'credit:1365', 'a80413fd5941ee4420c499c6228ef9babf770c374b2688b5fbc7c0feefde7746', 'a3ad5ef71ce18a70a14782343a8e86be2115340ddbe42bdd90ca97251a1bd458');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (32, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:24', 'credit:1445', 'a3ad5ef71ce18a70a14782343a8e86be2115340ddbe42bdd90ca97251a1bd458', '6bc72882ad67d5c0e7bcd5b6c01aef4f69ddda6cd77c18ce1ce5fe6f8d6be96e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (33, '2026-11-27T13:30:45.399Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:7', '', '6bc72882ad67d5c0e7bcd5b6c01aef4f69ddda6cd77c18ce1ce5fe6f8d6be96e', '3631263bcec82fff6cbb2ffca9cc9eb6901c508039ea421079f8749b5f17659e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (34, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:25', 'credit:1260', '3631263bcec82fff6cbb2ffca9cc9eb6901c508039ea421079f8749b5f17659e', '47fa8c28c045de22e50957d43fdbe136b2ae8582be3ea7be48889a059b77e3a7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (35, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:26', 'credit:1340', '47fa8c28c045de22e50957d43fdbe136b2ae8582be3ea7be48889a059b77e3a7', '0928d91fec95a75d46ecc48460a09ab28d8f66485756414773fce5c651dae070');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (36, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:27', 'payment:250', '0928d91fec95a75d46ecc48460a09ab28d8f66485756414773fce5c651dae070', '8a093b4946f18b8938984837118bc4f4a14b76cdee5591c0ac15dd00c05ac8a7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (37, '2026-11-27T13:30:45.399Z', 2, 'owner', 'CUSTOMER_CREATED', 'customer:8', '', '8a093b4946f18b8938984837118bc4f4a14b76cdee5591c0ac15dd00c05ac8a7', 'a602f72e265778dae1c3fd2ec73bf6cdd8f8c9b3b23e0ceab62ca48839ce0fd6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (38, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:28', 'credit:1395', 'a602f72e265778dae1c3fd2ec73bf6cdd8f8c9b3b23e0ceab62ca48839ce0fd6', 'f52c78f2aac4a7b44c85cec6f3c0715860f566dbe46400457d46c66a439c81b4');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (39, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:29', 'credit:1475', 'f52c78f2aac4a7b44c85cec6f3c0715860f566dbe46400457d46c66a439c81b4', 'c405101aa3ac9db364ef53bbe5583c4a1de170595d2cfbfc2ef44cd7a442e720');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (40, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:30', 'payment:250', 'c405101aa3ac9db364ef53bbe5583c4a1de170595d2cfbfc2ef44cd7a442e720', '7db6ae5f71b4049271f45a7a499b26c2aa01290de64e990325bf45375a26f20c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (41, '2026-11-27T13:30:45.399Z', 2, 'owner', 'KHATA_ENTRY_CREATED', 'entry:31', 'credit:1635', '7db6ae5f71b4049271f45a7a499b26c2aa01290de64e990325bf45375a26f20c', 'd5d1b3be87f2a3086494dbd99559ee90b5fc0c9caf8374d116d75534e7758a2f');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (42, '2026-11-27T13:30:45.620Z', NULL, 'system', 'SEED_SHOP', 'shop:2', 'Active', 'd5d1b3be87f2a3086494dbd99559ee90b5fc0c9caf8374d116d75534e7758a2f', '3fad0c122682c3e3a290a40e742ce2a2dfdff9dfe7b80be360e1e9d30319779c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (43, '2026-11-27T13:30:45.620Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:9', '', '3fad0c122682c3e3a290a40e742ce2a2dfdff9dfe7b80be360e1e9d30319779c', '7e3b822d8561900ce67138a45e28aafba84704666fd5d71d224f0b1e276256e6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (44, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:32', 'credit:450', '7e3b822d8561900ce67138a45e28aafba84704666fd5d71d224f0b1e276256e6', 'e2f1bc105d42f6a0e571c6691efb2051a4ad16a4a76061dfa690935a72522e4e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (45, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:33', 'credit:530', 'e2f1bc105d42f6a0e571c6691efb2051a4ad16a4a76061dfa690935a72522e4e', 'a1548d37e002d8595d40b6a83008c3c357ba13a5a1335b8ef1896dbe6103535c');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (46, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:34', 'payment:250', 'a1548d37e002d8595d40b6a83008c3c357ba13a5a1335b8ef1896dbe6103535c', '095c31273f923b812332b729b3ebd5c3e57799f5d93d67999676ff4b05ad6c9d');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (47, '2026-11-27T13:30:45.620Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:10', '', '095c31273f923b812332b729b3ebd5c3e57799f5d93d67999676ff4b05ad6c9d', '26c3b51030d74b904c1bdbb1427b761fcfa05f7213575db75702a87feeef2b96');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (48, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:35', 'credit:585', '26c3b51030d74b904c1bdbb1427b761fcfa05f7213575db75702a87feeef2b96', '98d57232bfc5bb7c74633b51412d856b8dd0eee4fca757e9d550db97d6868d70');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (49, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:36', 'credit:665', '98d57232bfc5bb7c74633b51412d856b8dd0eee4fca757e9d550db97d6868d70', '527e1da531479befdae35ba184a99cf0983a63ee4b755da2493beeace6c45015');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (50, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:37', 'payment:250', '527e1da531479befdae35ba184a99cf0983a63ee4b755da2493beeace6c45015', '15c7228542e0a3b3220f9d0b51dd362a944aa2e4bfbeec58e5187948de8574e1');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (51, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:38', 'credit:825', '15c7228542e0a3b3220f9d0b51dd362a944aa2e4bfbeec58e5187948de8574e1', '6726042f48145beb62ecb35f11c09268222ca1575422f9c157c477bc0c0dc9d6');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (52, '2026-11-27T13:30:45.620Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:11', '', '6726042f48145beb62ecb35f11c09268222ca1575422f9c157c477bc0c0dc9d6', 'dd7256c5171656b914e20ef65fc333a3af3201eedf8ff9200af3b25f2e619f6f');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (53, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:39', 'credit:720', 'dd7256c5171656b914e20ef65fc333a3af3201eedf8ff9200af3b25f2e619f6f', 'f2b38ac47be74a0a0964aec66ef6c43534c1f66b279f03b6f87273aa438cca0e');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (54, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:40', 'credit:800', 'f2b38ac47be74a0a0964aec66ef6c43534c1f66b279f03b6f87273aa438cca0e', '8e339a9055f63cec7dd2cb6cc0409f309bceed31c6e30ecc2a6f09f968c03a30');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (55, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:41', 'payment:250', '8e339a9055f63cec7dd2cb6cc0409f309bceed31c6e30ecc2a6f09f968c03a30', '07e827fe2f713fd8a77ee608a67f4699423ae04174700777ca6b5eab4a8c8606');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (56, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:42', 'credit:960', '07e827fe2f713fd8a77ee608a67f4699423ae04174700777ca6b5eab4a8c8606', '5d74bfee0a1d41530f8d2befa81386e8f8e8ac56c50c5be8519007f0479ddf6a');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (57, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:43', 'credit:1040', '5d74bfee0a1d41530f8d2befa81386e8f8e8ac56c50c5be8519007f0479ddf6a', '1b0ab6e23bce714afd63da20d0c906ab307523b9c0462ff9aaaee88cfff48fa0');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (58, '2026-11-27T13:30:45.620Z', 3, 'owner', 'CUSTOMER_CREATED', 'customer:12', '', '1b0ab6e23bce714afd63da20d0c906ab307523b9c0462ff9aaaee88cfff48fa0', 'e0c1c82dc0dc00ed83f95b0e95f3683d190cc2e787517c7356aeb3799ed76501');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (59, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:44', 'credit:855', 'e0c1c82dc0dc00ed83f95b0e95f3683d190cc2e787517c7356aeb3799ed76501', '33f882dade7d43f88163f0b28e84949e74685a799141ac68497f99fe03e7bbc0');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (60, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:45', 'credit:935', '33f882dade7d43f88163f0b28e84949e74685a799141ac68497f99fe03e7bbc0', '56862b9782d3cb05dd5efa96345395813e6dc4fabc3eb22e80f2019db542ce23');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (61, '2026-11-27T13:30:45.620Z', 3, 'owner', 'KHATA_ENTRY_CREATED', 'entry:46', 'payment:250', '56862b9782d3cb05dd5efa96345395813e6dc4fabc3eb22e80f2019db542ce23', 'beb13845943ea3416de3f3ee38acb77db6a7b5c958e19b373aded13309ab906d');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (62, '2026-11-27T13:30:45.846Z', NULL, 'system', 'SEED_SHOP', 'shop:3', 'Active', 'beb13845943ea3416de3f3ee38acb77db6a7b5c958e19b373aded13309ab906d', '3d5dd5d84a1553f0b4ee8ae818e54aa26838629ceec7345c60000d6ec464af3f');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (63, '2026-11-27T13:30:46.062Z', NULL, 'system', 'SEED_SHOP', 'shop:4', 'Pending', '3d5dd5d84a1553f0b4ee8ae818e54aa26838629ceec7345c60000d6ec464af3f', '96b91f0d68be10a57c86dd6bc373f4876578e0aee33b8744f2e007d29f07cbef');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (64, '2026-11-27T13:30:46.277Z', NULL, 'system', 'SEED_SHOP', 'shop:5', 'Active', '96b91f0d68be10a57c86dd6bc373f4876578e0aee33b8744f2e007d29f07cbef', '79f3cdf327ec1a9f73ca31596ceff66dde45810dbf954dd095b654cb27ec1e8a');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (65, '2026-11-27T13:30:46.496Z', NULL, 'system', 'SEED_SHOP', 'shop:6', 'Rejected', '79f3cdf327ec1a9f73ca31596ceff66dde45810dbf954dd095b654cb27ec1e8a', 'cc293fd983183456653ad8fee0eea5b1bf0d6570275188c8c1d39fe57a9005e7');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (66, '2026-11-27T13:30:46.712Z', NULL, 'system', 'SEED_SHOP', 'shop:7', 'Suspended', 'cc293fd983183456653ad8fee0eea5b1bf0d6570275188c8c1d39fe57a9005e7', '878d98add9657c51c645a187644db4eda636d9a113be74ef20de33f2e712a7b3');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (67, '2026-11-27T13:30:46.935Z', NULL, 'system', 'SEED_SHOP', 'shop:8', 'Pending', '878d98add9657c51c645a187644db4eda636d9a113be74ef20de33f2e712a7b3', '2011f1eb41f13a4a8f89d86669408863d52431244b52be2405c88b952806667f');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (68, '2026-11-27T13:30:46.936Z', 2, 'owner', 'CATALOG_SEEDED', 'shop:1', '', '2011f1eb41f13a4a8f89d86669408863d52431244b52be2405c88b952806667f', '981dddf4c22f38d3f760f60c14b61cc57627d7548fa2588ce7ce15e984faba21');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (69, '2026-11-27T13:30:46.936Z', 3, 'owner', 'CATALOG_SEEDED', 'shop:2', '', '981dddf4c22f38d3f760f60c14b61cc57627d7548fa2588ce7ce15e984faba21', '4bfee2a47b574fd39ad41211fcd56c62db53b7dbb9dd9c9c3536bcab89da3118');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (70, '2026-11-27T13:30:46.936Z', 4, 'owner', 'CATALOG_SEEDED', 'shop:3', '', '4bfee2a47b574fd39ad41211fcd56c62db53b7dbb9dd9c9c3536bcab89da3118', '2984b9ea2311669422253c6dcf2101db0c0bf907c43326206b51e27605703b06');
INSERT INTO audit_log (id, ts, actor_id, actor_role, action, target, detail, prev_hash, hash) VALUES (71, '2026-11-27T13:30:46.936Z', 6, 'owner', 'CATALOG_SEEDED', 'shop:5', '', '2984b9ea2311669422253c6dcf2101db0c0bf907c43326206b51e27605703b06', 'a2834213a2e63a10fe48417376104d56486f2edfaa87c75d41e60258864f5b01');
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
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (1, 1, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (2, 1, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (3, 1, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (4, 1, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (5, 1, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (6, 2, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (7, 2, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (8, 2, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (9, 2, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (10, 2, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (11, 3, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (12, 3, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (13, 3, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (14, 3, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (15, 3, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (16, 5, 'Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (17, 5, 'Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (18, 5, 'Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (19, 5, 'Olper''s Milk 1L', 'Dairy', 290, 3, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
INSERT INTO products (id, shop_id, name, category, price, stock, min_stock, expires_on, archived, version, created_at) VALUES (20, 5, 'National Chili Powder 200g', 'Spices', 240, 2, 5, NULL, 0, 1, '2026-11-27T13:30:46.936Z');
COMMIT;
