const express = require('express');
const { randomBytes, createHash } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { requireAuth, requireRole } = require('../middleware/auth');
const { appendAudit } = require('../audit');
const { HttpError, notFound, rateLimitResponse } = require('../http');
const v = require('../validate');

const nextStatus = {
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Packed', 'Cancelled'],
  Packed: ['Out for delivery', 'Cancelled'],
  'Out for delivery': ['Delivered'],
  Delivered: [],
  Cancelled: []
};

function expiry(value) {
  if (value === '' || value === null || value === undefined) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new TypeError('Choose a valid expiry date');
  }
  return value;
}

const productRules = {
  name: v.text(2, 60), category: v.text(2, 60), price: v.integer(1, 500000),
  stock: v.integer(0, 1000000), minStock: v.integer(0, 1000000), expiresOn: expiry
};

function productList(db, shopId, publicOnly = false) {
  const rows = db.prepare(`
    SELECT id, name, category, price, stock, min_stock AS minStock, expires_on AS expiresOn, version
    FROM products WHERE shop_id = ? AND archived = 0
      AND (? = 0 OR (stock > 0 AND (expires_on IS NULL OR expires_on >= date('now', '+5 hours'))))
    ORDER BY id DESC
  `).all(shopId, publicOnly ? 1 : 0);
  return rows;
}

function cartItems(value) {
  if (!Array.isArray(value) || !value.length || value.length > 20) throw new TypeError('Choose 1–20 products');
  const items = value.map(item => v.validate(item, {
    productId: v.integer(1, Number.MAX_SAFE_INTEGER), quantity: v.integer(1, 100)
  }));
  if (new Set(items.map(item => item.productId)).size !== items.length) throw new TypeError('Each product may appear once');
  return items.sort((a, b) => a.productId - b.productId);
}

function requestId(value) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new TypeError('Reload checkout and try again');
  }
  return value.toLowerCase();
}

function publicOrder(db, order) {
  return {
    id: order.id, status: order.status, total: order.total, createdAt: order.created_at,
    paymentMethod: 'Cash on Delivery',
    items: db.prepare('SELECT product_name AS name, quantity, unit_price AS unitPrice FROM order_items WHERE order_id = ? AND shop_id = ?')
      .all(order.id, order.shop_id)
  };
}

function commerceRoutes() {
  const router = express.Router();
  const ownerOnly = [requireAuth, requireRole('owner')];
  const checkoutLimit = rateLimit({ windowMs: 3600000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, handler: rateLimitResponse });
  const trackingLimit = rateLimit({ windowMs: 60000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, handler: rateLimitResponse });

  router.get('/inventory/products', ownerOnly, (req, res) => res.json(productList(req.app.locals.db, req.user.shopId)));

  router.post('/inventory/products', ownerOnly, (req, res) => {
    const data = v.validate(req.body, productRules);
    const db = req.app.locals.db;
    const id = db.transaction(() => {
      const result = db.prepare('INSERT INTO products (shop_id, name, category, price, stock, min_stock, expires_on) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(req.user.shopId, data.name, data.category, data.price, data.stock, data.minStock, data.expiresOn);
      appendAudit(db, { actor: req.user, action: 'PRODUCT_CREATED', target: 'product:' + result.lastInsertRowid });
      return Number(result.lastInsertRowid);
    }).immediate();
    res.status(201).json(productList(db, req.user.shopId).find(product => product.id === id));
  });

  router.patch('/inventory/products/:id', ownerOnly, (req, res) => {
    const id = v.id(req.params.id);
    const data = v.validate(req.body, { ...productRules, version: v.integer(1, Number.MAX_SAFE_INTEGER) });
    const db = req.app.locals.db;
    db.transaction(() => {
      const existing = db.prepare('SELECT version FROM products WHERE id = ? AND shop_id = ? AND archived = 0').get(id, req.user.shopId);
      if (!existing) throw notFound();
      if (existing.version !== data.version) throw new HttpError(409, 'PRODUCT_CHANGED', 'This product changed. Reload inventory before editing it.');
      const reserved = db.prepare(`SELECT COALESCE(SUM(i.quantity), 0) AS quantity FROM order_items i
        JOIN orders o ON o.id = i.order_id AND o.shop_id = i.shop_id
        WHERE i.product_id = ? AND i.shop_id = ? AND o.status NOT IN ('Delivered', 'Cancelled')`).get(id, req.user.shopId);
      if (data.stock + reserved.quantity > 1000000) throw new HttpError(409, 'STOCK_LIMIT', 'Available and reserved stock together must be at most 1,000,000 units');
      const changed = db.prepare(`UPDATE products SET name = ?, category = ?, price = ?, stock = ?, min_stock = ?, expires_on = ?
        , version = version + 1 WHERE id = ? AND shop_id = ? AND archived = 0 AND version = ?`)
        .run(data.name, data.category, data.price, data.stock, data.minStock, data.expiresOn, id, req.user.shopId, data.version);
      if (!changed.changes) throw notFound();
      appendAudit(db, { actor: req.user, action: 'PRODUCT_UPDATED', target: 'product:' + id });
    }).immediate();
    res.json(productList(db, req.user.shopId).find(product => product.id === id));
  });

  router.delete('/inventory/products/:id', ownerOnly, (req, res) => {
    const id = v.id(req.params.id);
    const db = req.app.locals.db;
    db.transaction(() => {
      const changed = db.prepare('UPDATE products SET archived = 1 WHERE id = ? AND shop_id = ? AND archived = 0').run(id, req.user.shopId);
      if (!changed.changes) throw notFound();
      appendAudit(db, { actor: req.user, action: 'PRODUCT_ARCHIVED', target: 'product:' + id });
    }).immediate();
    res.json({ id, archived: true });
  });

  router.get('/shops/:id/catalog', (req, res) => {
    const id = v.id(req.params.id);
    const db = req.app.locals.db;
    const shop = db.prepare("SELECT id, name, category, city, address, description FROM shops WHERE id = ? AND status = 'Active'").get(id);
    if (!shop) throw notFound();
    res.json({ shop, products: productList(db, id, true) });
  });

  router.post('/shops/:id/orders', checkoutLimit, (req, res) => {
    const shopId = v.id(req.params.id);
    const data = v.validate(req.body, {
      customerName: v.text(2, 50), phone: v.phone, address: v.text(5, 120), items: cartItems, requestId
    });
    const db = req.app.locals.db;
    const result = db.transaction(() => {
      if (!db.prepare("SELECT 1 FROM shops WHERE id = ? AND status = 'Active'").get(shopId)) throw notFound();
      const hash = createHash('sha256').update(JSON.stringify(data)).digest('hex');
      const previous = db.prepare('SELECT * FROM orders WHERE shop_id = ? AND request_id = ?').get(shopId, data.requestId);
      if (previous) {
        if (previous.request_hash !== hash) throw new HttpError(409, 'CHECKOUT_CONFLICT', 'This checkout reference was already used');
        return { ...publicOrder(db, previous), receipt: previous.receipt };
      }
      const products = data.items.map(item => {
        const product = db.prepare(`SELECT id, name, price, stock FROM products WHERE id = ? AND shop_id = ? AND archived = 0
          AND (expires_on IS NULL OR expires_on >= date('now', '+5 hours'))`).get(item.productId, shopId);
        if (!product || product.stock < item.quantity) throw new HttpError(409, 'OUT_OF_STOCK', 'One or more products are unavailable. Refresh your cart.');
        return { ...product, quantity: item.quantity };
      });
      const total = products.reduce((sum, product) => sum + product.price * product.quantity, 0);
      if (total > 50000000) throw new HttpError(400, 'VALIDATION_ERROR', 'The order total is too large');
      const receipt = randomBytes(24).toString('hex');
      const id = Number(db.prepare(`INSERT INTO orders (shop_id, customer_name, phone, address, total, receipt, request_id, request_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(shopId, data.customerName, data.phone, data.address, total, receipt, data.requestId, hash).lastInsertRowid);
      for (const product of products) {
        db.prepare('UPDATE products SET stock = stock - ?, version = version + 1 WHERE id = ? AND shop_id = ?').run(product.quantity, product.id, shopId);
        db.prepare('INSERT INTO order_items (shop_id, order_id, product_id, product_name, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?)')
          .run(shopId, id, product.id, product.name, product.quantity, product.price);
      }
      appendAudit(db, { action: 'ORDER_PLACED', target: 'order:' + id, detail: 'shop:' + shopId });
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND shop_id = ?').get(id, shopId);
      return { ...publicOrder(db, order), receipt };
    }).immediate();
    res.status(201).json(result);
  });

  router.post('/orders/track', trackingLimit, (req, res) => {
    const { receipt } = v.validate(req.body, { receipt: value => {
      if (typeof value !== 'string' || !/^[a-f0-9]{48}$/.test(value)) throw new TypeError('Enter the 48-character receipt reference');
      return value;
    } });
    const db = req.app.locals.db;
    const order = db.prepare('SELECT * FROM orders WHERE receipt = ?').get(receipt);
    if (!order) throw notFound();
    res.json(publicOrder(db, order));
  });

  router.get('/orders', ownerOnly, (req, res) => {
    const db = req.app.locals.db;
    const orders = db.prepare('SELECT * FROM orders WHERE shop_id = ? ORDER BY id DESC').all(req.user.shopId);
    res.json(orders.map(order => ({
      ...publicOrder(db, order), customer: order.customer_name, phone: v.maskPhone(order.phone), address: order.address,
      nextStatuses: nextStatus[order.status]
    })));
  });

  router.patch('/orders/:id/status', ownerOnly, (req, res) => {
    const id = v.id(req.params.id);
    const { status } = v.validate(req.body, { status: v.oneOf(...Object.keys(nextStatus)) });
    const db = req.app.locals.db;
    db.transaction(() => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND shop_id = ?').get(id, req.user.shopId);
      if (!order) throw notFound();
      if (order.status === status) return;
      if (!nextStatus[order.status].includes(status)) throw new HttpError(409, 'INVALID_TRANSITION', 'That order status change is not allowed');
      if (status === 'Cancelled') {
        for (const item of db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ? AND shop_id = ?').all(id, req.user.shopId)) {
          db.prepare('UPDATE products SET stock = stock + ?, version = version + 1 WHERE id = ? AND shop_id = ?').run(item.quantity, item.product_id, req.user.shopId);
        }
      }
      db.prepare('UPDATE orders SET status = ? WHERE id = ? AND shop_id = ?').run(status, id, req.user.shopId);
      appendAudit(db, { actor: req.user, action: 'ORDER_STATUS_CHANGED', target: 'order:' + id, detail: status });
    }).immediate();
    res.json({ id, status, nextStatuses: nextStatus[status] });
  });

  router.get('/reports', ownerOnly, (req, res) => {
    const { days } = v.validate(req.query, { days: v.optional(v.oneOf('7', '30', '90'), '7') });
    const db = req.app.locals.db;
    const totals = db.prepare(`SELECT COALESCE(SUM(CASE type WHEN 'payment' THEN amount ELSE 0 END), 0) AS collections,
      COALESCE(SUM(CASE type WHEN 'credit' THEN amount ELSE 0 END), 0) AS credits,
      COUNT(CASE WHEN type = 'credit' THEN 1 END) AS creditCount
      FROM khata_entries WHERE shop_id = ? AND created_at >= ?`)
      .get(req.user.shopId, new Date(Date.now() - Number(days) * 86400000).toISOString());
    const debtors = db.prepare(`SELECT c.id, c.name, c.phone,
      SUM(CASE e.type WHEN 'credit' THEN e.amount ELSE -e.amount END) AS balance
      FROM customers c JOIN khata_entries e ON e.customer_id = c.id AND e.shop_id = c.shop_id
      WHERE c.shop_id = ? GROUP BY c.id HAVING balance > 0 ORDER BY balance DESC`).all(req.user.shopId);
    const audit = db.prepare('SELECT ts, action, target FROM audit_log WHERE actor_id = ? ORDER BY id DESC LIMIT 30').all(req.user.id);
    const sales = db.prepare("SELECT COALESCE(SUM(total), 0) AS deliveredSales FROM orders WHERE shop_id = ? AND status = 'Delivered' AND created_at >= ?")
      .get(req.user.shopId, new Date(Date.now() - Number(days) * 86400000).toISOString());
    res.json({ days: Number(days), ...totals, ...sales, debtors: debtors.map(row => ({ ...row, phone: v.maskPhone(row.phone) })), audit });
  });
  return router;
}

module.exports = { commerceRoutes };
