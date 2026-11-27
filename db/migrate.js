const fs = require('node:fs');
const path = require('node:path');

function migrate(db) {
  db.transaction(() => {
    for (const filename of ['session.sql', 'admin.sql', 'commerce.sql']) {
      db.exec(fs.readFileSync(path.join(__dirname, filename), 'utf8'));
    }
    const productColumns = db.prepare('PRAGMA table_info(products)').all();
    if (!productColumns.some(column => column.name === 'version')) {
      db.exec('ALTER TABLE products ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
    }
  }).immediate();
}

module.exports = { migrate };
