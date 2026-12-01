// Evidence harness for the existing application; all data is disposable.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const express = require('express');
const { setupDb } = require('../db/setup');
const { openDb } = require('../server/db');
const { createApp } = require('../server/app');
const root = path.resolve(__dirname, '..');
const directory = path.join(root, 'tmp/activity6');
const output = path.join(root, 'evidence/activity6-http-records.json');
fs.mkdirSync(directory, { recursive: true });
const filename = path.join(directory, 'evidence.db');
setupDb(filename);
const db = openDb(filename);
const app = createApp({ db, jwtSecret: randomBytes(48).toString('hex') });
const recorded = [];
const redact = value => {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key, /password|token|authorization|secret|password_hash/i.test(key) ? '[redacted]' : redact(item)
  ]));
  return value;
};
const save = () => fs.writeFileSync(output, JSON.stringify({
  scope: 'Recorded HTTP requests to the actual Dukaan Saathi Express application; disposable SQLite database.',
  capturedAt: new Date().toISOString(), records: recorded
}, null, 2) + '\n');
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const shell = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title>
<style>*{box-sizing:border-box}body{font:16px Arial,sans-serif;margin:0;background:#f2f4f7;color:#182331}main{max-width:1180px;margin:auto;padding:32px}h1{font-size:30px;margin:0 0 10px}h2{font-size:19px;margin:0 0 10px}p{line-height:1.5}.note{color:#4b5867}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.card{background:white;border:1px solid #d8dee7;border-radius:10px;padding:19px;break-inside:avoid}.status{font-weight:bold;color:#136238}pre{font:13px/1.4 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0 0;background:#f7f8fa;padding:12px;border-radius:5px}.path{font:14px Consolas,monospace;color:#9b4715}.wide{grid-column:1/-1}</style>
</head><body><main><h1>${escape(title)}</h1><p class="note">Dukaan Saathi | Activity 6 | Actual recorded results from the existing Express application.<br>Evidence viewer only; credentials and complete JWTs are redacted. This is not a screenshot of browser developer tools.</p>${body}</main></body></html>`;
const harness = express();
harness.get('/evidence/:section', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.params.section === 'database') {
    const tables = ['users', 'shops', 'customers', 'khata_entries', 'audit_log', 'auth_sessions'];
    const integrity = db.prepare('PRAGMA integrity_check').get();
    const proof = {
      engine: 'SQLite', databaseFile: 'tmp/activity6/evidence.db (disposable)',
      tables: Object.fromEntries(tables.map(table => [table, db.prepare('SELECT COUNT(*) AS count FROM ' + table).get().count])),
      storedPasswordFormat: '$2b$12$... (bcrypt cost 12; full hashes omitted)',
      integrity,
      registeredDemoShop: db.prepare("SELECT id,name,status FROM shops WHERE name = 'Activity 6 Browser Store'").get() || null,
      submittedCustomer: db.prepare("SELECT id,name,shop_id FROM customers WHERE name = 'Activity Six Customer'").get() || null,
      submittedEntries: db.prepare("SELECT customer_id,type,amount,note FROM khata_entries WHERE note LIKE 'Activity 6 %' ORDER BY id").all()
    };
    return res.type('html').send(shell('Database persistence evidence', `<div class="card"><h2>Stored records retrieved from SQLite</h2><pre>${escape(JSON.stringify(proof, null, 2))}</pre></div>`));
  }
  const groups = {
    authentication: ['Owner login', 'Valid JWT', 'Missing JWT', 'Invalid JWT', 'Modified JWT', 'Wrong password'],
    authorization: ['Owner denied approval', 'Admin denied Khata', 'Cross-shop record denied', 'Invalid amount rejected', 'SQL injection rejected', 'Logout revokes JWT']
  };
  const group = groups[req.params.section];
  if (!group) return res.sendStatus(404);
  const cards = group.map(label => {
    const record = recorded.findLast(item => item.label === label);
    if (!record) return `<div class="card"><h2>${escape(label)}</h2><p>No record yet.</p></div>`;
    let body = record.response.body;
    if (label === 'Owner login') body = { token: '[signed JWT redacted]', user: body.user };
    return `<div class="card"><h2>${escape(label)}</h2><div class="path">${escape(record.request.method + ' ' + record.request.path)}</div><p class="status">HTTP ${record.response.status}</p><p class="note">Authorization: ${escape(record.request.authorization)}</p><pre>${escape(JSON.stringify(body, null, 2))}</pre></div>`;
  }).join('');
  res.type('html').send(shell(req.params.section === 'authentication' ? 'Authentication and JWT evidence' : 'Authorization and secure-input evidence', `<div class="grid">${cards}</div>`));
});
harness.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  const json = res.json.bind(res);
  res.json = body => {
    recorded.push({ at: new Date().toISOString(), label: req.get('X-Evidence-Label') || 'Browser request',
      request: { method: req.method, path: req.originalUrl,
        authorization: req.get('Authorization') ? 'Bearer [redacted]' : 'none', body: redact(req.body) ?? null },
      response: { status: res.statusCode, body: redact(body) }
    });
    save();
    return json(body);
  };
  next();
});
harness.use(app);
const server = harness.listen(3001, '127.0.0.1', () => {
  console.log('Existing Dukaan Saathi application with disposable Activity 6 data: http://localhost:3001');
  console.log('Recorded response viewers: /evidence/authentication, /evidence/authorization, /evidence/database');
});
server.once('error', error => { console.error(error.message); db.close(); process.exitCode = 1; });
