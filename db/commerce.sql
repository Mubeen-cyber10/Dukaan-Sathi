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
