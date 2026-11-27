const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setupDb } = require('../db/setup');
const { openDb } = require('../server/db');
const { backup } = require('../db/backup');
const { verifyAudit } = require('../server/routes/admin');

const root = path.join(__dirname, '..');
const tables = ['users', 'shops', 'customers', 'khata_entries', 'audit_log',
  'plans', 'shop_subscriptions', 'products', 'orders', 'order_items', 'disputes', 'auth_sessions'];

function quote(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number') return String(value);
  return "'" + String(value).replaceAll("'", "''") + "'";
}

async function prepareDatabase() {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'dukaan-package-'));
  const filename = path.join(temporary, 'seed.db');
  try {
    setupDb(filename);
    const generatedBackup = await backup(filename);
    const destination = path.join(root, 'db', 'backups', 'dukaan-backup-' + new Date().toISOString().slice(0, 10) + '.db');
    fs.renameSync(generatedBackup, destination);
    const db = openDb(filename);
    let dump;
    try {
      dump = ['schema.sql', 'session.sql', 'admin.sql', 'commerce.sql']
        .map(name => fs.readFileSync(path.join(root, 'db', name), 'utf8')).join('\n') + '\nBEGIN TRANSACTION;\n';
      for (const table of tables) {
        // Table identifiers come only from the fixed list above.
        for (const row of db.prepare('SELECT * FROM ' + table).all()) {
          const columns = Object.keys(row);
          dump += 'INSERT INTO ' + table + ' (' + columns.join(', ') + ') VALUES (' +
            columns.map(column => quote(row[column])).join(', ') + ');\n';
        }
      }
      dump += 'COMMIT;\n';
    } finally {
      db.close();
    }
    const restored = openDb(path.join(temporary, 'restored.db'), { fileMustExist: false });
    try {
      restored.exec(dump);
      if (!verifyAudit(restored).valid) throw new Error('Dump audit verification failed');
      if (restored.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Dump foreign key check failed');
    } finally {
      restored.close();
    }
    fs.writeFileSync(path.join(root, 'db', 'dukaan-dump.sql'), dump);
    console.log('Fresh seed backup and SQL dump restored and verified.');
    return destination;
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

if (require.main === module) prepareDatabase().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { prepareDatabase };
