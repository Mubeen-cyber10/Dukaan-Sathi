require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { openDb } = require('../server/db');

async function backup(filename) {
  const folder = path.join(__dirname, 'backups');
  fs.mkdirSync(folder, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destination = path.join(folder, 'dukaan-' + timestamp + '.db');
  const db = openDb(filename);
  try {
    await db.backup(destination);
    console.log('Backup written to ' + destination);
    return destination;
  } finally {
    db.close();
  }
}

if (require.main === module) {
  backup().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { backup };
