const express = require('express');
const { createHash } = require('node:crypto');
const { requireAuth, requireRole } = require('../middleware/auth');
const { appendAudit } = require('../audit');
const { HttpError, notFound } = require('../http');
const v = require('../validate');

function verifyAudit(db) {
  const rows = db.prepare('SELECT * FROM audit_log ORDER BY id').all();
  let previous = '0'.repeat(64);
  for (const row of rows) {
    const actor = JSON.stringify([row.actor_id, row.actor_role]);
    const hash = createHash('sha256').update(previous + row.ts + actor + row.action + row.target + row.detail).digest('hex');
    if (row.prev_hash !== previous || row.hash !== hash) {
      return { valid: false, count: rows.length, brokenId: row.id, message: 'Audit integrity check failed' };
    }
    previous = row.hash;
  }
  return { valid: true, count: rows.length, latestHash: previous, message: 'All stored audit records verified' };
}

function auditEntries(db) {
  // Financial details and private customer identifiers remain within the owner scope.
  return db.prepare('SELECT id, ts, actor_id, actor_role, action, target, prev_hash, hash FROM audit_log ORDER BY id').all()
    .map(row => ({
      id: row.id, timestamp: row.ts, actor: row.actor_id === null ? 'System' : 'User #' + row.actor_id,
      role: row.actor_role, action: row.action,
      details: /KHATA|CUSTOMER|PHONE/.test(row.action) ? 'Private shop activity' : row.target,
      prevHash: row.prev_hash, hash: row.hash
    }));
}

function plans(db) {
  return db.prepare(`
    SELECT p.id, p.name, p.price, p.staff_limit AS staffLimit,
      COUNT(CASE WHEN shops.status = 'Active' THEN 1 END) AS activeSubscribers
    FROM plans p
    LEFT JOIN shops ON p.id = COALESCE(
      (SELECT plan_id FROM shop_subscriptions WHERE shop_id = shops.id), 'free'
    )
    GROUP BY p.id ORDER BY p.price, p.id
  `).all();
}

function adminRoutes() {
  const router = express.Router();
  const admin = [requireAuth, requireRole('admin')];
  const owner = [requireAuth, requireRole('owner')];

  router.get('/admin/summary', admin, (req, res) => {
    const db = req.app.locals.db;
    const counts = db.prepare(`
      SELECT COUNT(*) AS shops,
        COUNT(CASE WHEN status = 'Pending' THEN 1 END) AS pending,
        COUNT(CASE WHEN status = 'Active' THEN 1 END) AS activeSubscriptions
      FROM shops
    `).get();
    counts.openDisputes = db.prepare("SELECT COUNT(*) AS total FROM disputes WHERE status != 'Resolved'").get().total;
    counts.monthlySignups = db.prepare(`
      SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS total FROM shops
      GROUP BY substr(created_at, 1, 7) ORDER BY month DESC LIMIT 6
    `).all().reverse();
    res.json(counts);
  });

  router.get('/admin/audit', admin, (req, res) => {
    const db = req.app.locals.db;
    res.json({ entries: auditEntries(db), verification: verifyAudit(db) });
  });
  router.get('/admin/audit/verify', admin, (req, res) => res.json(verifyAudit(req.app.locals.db)));
  router.get('/admin/plans', admin, (req, res) => res.json(plans(req.app.locals.db)));
  router.get('/admin/plan-assignments', admin, (req, res) => {
    const rows = req.app.locals.db.prepare('SELECT shop_id, plan_id FROM shop_subscriptions').all();
    res.json(Object.fromEntries(rows.map(row => [row.shop_id, row.plan_id])));
  });
  router.patch('/admin/plans/:id', admin, (req, res) => {
    const { price, staffLimit } = v.validate(req.body, { price: v.integer(0, 50000), staffLimit: v.integer(1, 50) });
    const db = req.app.locals.db;
    db.transaction(() => {
      const existing = db.prepare('SELECT id FROM plans WHERE id = ?').get(req.params.id);
      if (!existing) throw notFound();
      db.prepare('UPDATE plans SET price = ?, staff_limit = ? WHERE id = ?').run(price, staffLimit, existing.id);
      appendAudit(db, { actor: req.user, action: 'PLAN_UPDATED', target: 'plan:' + existing.id });
    }).immediate();
    res.json(plans(db).find(plan => plan.id === req.params.id));
  });
  router.patch('/admin/shops/:id/plan', admin, (req, res) => {
    const id = v.id(req.params.id);
    const { planId } = v.validate(req.body, { planId: v.oneOf('free', 'standard', 'pro') });
    const db = req.app.locals.db;
    db.transaction(() => {
      if (!db.prepare('SELECT id FROM shops WHERE id = ?').get(id)) throw notFound();
      db.prepare(`INSERT INTO shop_subscriptions (shop_id, plan_id) VALUES (?, ?)
        ON CONFLICT(shop_id) DO UPDATE SET plan_id = excluded.plan_id`).run(id, planId);
      appendAudit(db, { actor: req.user, action: 'SHOP_PLAN_UPDATED', target: 'shop:' + id, detail: planId });
    }).immediate();
    res.json({ shopId: id, planId });
  });

  router.get('/disputes', owner, (req, res) => {
    const rows = req.app.locals.db.prepare(`
      SELECT id, type, description, status, resolution, created_at AS createdAt
      FROM disputes WHERE shop_id = ? ORDER BY id DESC
    `).all(req.user.shopId);
    res.json(rows);
  });
  router.post('/disputes', owner, (req, res) => {
    const data = v.validate(req.body, {
      type: v.oneOf('Shop listing', 'Order issue', 'Khata concern', 'Other'), description: v.text(10, 500)
    });
    const db = req.app.locals.db;
    const id = db.transaction(() => {
      if (!req.user.shopId) throw notFound();
      const result = db.prepare('INSERT INTO disputes (shop_id, reporter_id, type, description) VALUES (?, ?, ?, ?)')
        .run(req.user.shopId, req.user.id, data.type, data.description);
      appendAudit(db, { actor: req.user, action: 'DISPUTE_CREATED', target: 'dispute:' + result.lastInsertRowid });
      return Number(result.lastInsertRowid);
    }).immediate();
    res.status(201).json({ id, status: 'Open' });
  });
  router.get('/admin/disputes', admin, (req, res) => {
    res.json(req.app.locals.db.prepare(`
      SELECT d.id, d.type, d.description, d.status, d.resolution, d.created_at AS createdAt,
        shops.name AS shopName FROM disputes d JOIN shops ON shops.id = d.shop_id ORDER BY d.id DESC
    `).all());
  });
  router.patch('/admin/disputes/:id', admin, (req, res) => {
    const id = v.id(req.params.id);
    const data = v.validate(req.body, {
      status: v.oneOf('Under Review', 'Resolved'),
      resolution: req.body?.status === 'Resolved' ? v.text(10, 500) : v.optional(v.text(0, 500))
    });
    const db = req.app.locals.db;
    db.transaction(() => {
      const existing = db.prepare('SELECT status FROM disputes WHERE id = ?').get(id);
      if (!existing) throw notFound();
      if (existing.status === 'Resolved') throw new HttpError(409, 'ALREADY_RESOLVED', 'This dispute is already resolved');
      db.prepare(`UPDATE disputes SET status = ?, resolution = ?, resolved_by = ?, resolved_at = ? WHERE id = ?`)
        .run(data.status, data.resolution, data.status === 'Resolved' ? req.user.id : null,
          data.status === 'Resolved' ? new Date().toISOString() : null, id);
      appendAudit(db, { actor: req.user, action: 'DISPUTE_' + (data.status === 'Resolved' ? 'RESOLVED' : 'REVIEWED'), target: 'dispute:' + id });
    }).immediate();
    res.json({ id, status: data.status, resolution: data.resolution });
  });

  return router;
}

module.exports = { adminRoutes, verifyAudit };
