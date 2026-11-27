function seedAdmin(db) {
  const insert = db.prepare('INSERT OR IGNORE INTO plans (id, name, price, staff_limit) VALUES (?, ?, ?, ?)');
  insert.run('free', 'Free Starter', 0, 1);
  insert.run('standard', 'Standard Dukaan', 1500, 3);
  insert.run('pro', 'Pro Merchant', 3500, 10);
  db.prepare("INSERT OR IGNORE INTO shop_subscriptions (shop_id, plan_id) SELECT id, 'free' FROM shops").run();
}

module.exports = { seedAdmin };
