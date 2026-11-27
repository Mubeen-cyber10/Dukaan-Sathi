const { appendAudit } = require('../server/audit');

function seedCommerce(db) {
  const products = [
    ['Habib Cooking Oil 5L', 'Oil & Ghee', 2650, 14, 5],
    ['Guard Rice Supreme 5kg', 'Grains & Pulses', 1800, 22, 8],
    ['Tapal Danedar Tea 450g', 'Beverages', 950, 18, 6],
    ["Olper's Milk 1L", 'Dairy', 290, 3, 5],
    ['National Chili Powder 200g', 'Spices', 240, 2, 5]
  ];
  const insert = db.prepare('INSERT INTO products (shop_id, name, category, price, stock, min_stock) VALUES (?, ?, ?, ?, ?, ?)');
  for (const shop of db.prepare("SELECT id, owner_id FROM shops WHERE status = 'Active'").all()) {
    for (const product of products) insert.run(shop.id, ...product);
    appendAudit(db, {
      actor: { id: shop.owner_id, role: 'owner' }, action: 'CATALOG_SEEDED', target: 'shop:' + shop.id
    });
  }
}

module.exports = { seedCommerce };
