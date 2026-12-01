// Run the existing application with disposable data for repeatable security screenshots.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { setupDb } = require('../db/setup');
const { openDb } = require('../server/db');
const { createApp } = require('../server/app');
const root = path.resolve(__dirname, '..');
const temporary = path.join(root, 'tmp', 'activity5');
const fixtures = path.join(temporary, 'fixtures');
fs.mkdirSync(fixtures, { recursive: true });
fs.copyFileSync(path.join(root, 'evidence/screenshots/01-login.png'), path.join(fixtures, 'shop-document.png'));
fs.writeFileSync(path.join(fixtures, 'unsupported.txt'), 'Unsupported document screening test.');
fs.writeFileSync(path.join(fixtures, 'large-document.pdf'), Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(3 * 1024 * 1024)]));
fs.copyFileSync(path.join(fixtures, 'shop-document.png'), path.join(fixtures, 'document.exe.png'));
const filename = path.join(temporary, 'security-test.db');
setupDb(filename);
const db = openDb(filename);
const app = createApp({ db, jwtSecret: randomBytes(48).toString('hex') });
// A legacy stored-value fixture exercises output rendering independently of input rejection.
db.prepare('UPDATE shops SET description = ? WHERE id = ?')
  .run('<img src=x onerror=alert(1)> <script>alert(1)</script>', 5);
const server = app.listen(3001, '127.0.0.1', () => {
  console.log('Dukaan Saathi security evidence server: http://localhost:3001');
  console.log('Database and file fixtures are disposable and isolated under tmp/activity5/.');
});
server.once('error', error => { console.error(error.message); db.close(); process.exitCode = 1; });
