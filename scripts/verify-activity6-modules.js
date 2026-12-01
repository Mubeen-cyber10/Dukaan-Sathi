const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openDb } = require('../server/db');
const { verifyAudit } = require('../server/routes/admin');
const root = path.resolve(__dirname, '..');
const base = 'http://localhost:3001';
async function call(label, endpoint, { token, method = 'GET', body } = {}) {
  const response = await fetch(base + endpoint, { method,
    headers: { 'Content-Type': 'application/json', 'X-Evidence-Label': label,
      ...(token && { Authorization: 'Bearer ' + token }) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, body: await response.json() };
}
async function main() {
  const records = JSON.parse(fs.readFileSync(path.join(root, 'evidence/activity6-http-records.json'))).records;
  const browser = records.filter(record => record.label === 'Browser request');
  const registration = browser.find(record => record.request.method === 'POST' && record.request.path === '/api/shops/register' &&
    record.request.body.shopName === 'Activity 6 Browser Store');
  assert.equal(registration?.response.status, 201);
  assert.equal(registration.response.body.status, 'Pending');
  const shopId = registration.response.body.shopId;
  assert.ok(browser.some(record => record.request.path === '/api/admin/shops' && record.response.body.some?.(shop => shop.id === shopId)));
  assert.ok(browser.some(record => record.request.method === 'PATCH' && record.request.path === '/api/admin/shops/' + shopId + '/status' && record.response.status === 200));
  assert.ok(browser.some(record => record.request.path === '/api/shops/public' && record.response.body.some?.(shop => shop.id === shopId && shop.name === 'Activity 6 Browser Store')));
  const created = browser.find(record => record.request.path === '/api/khata/customers' && record.request.method === 'POST' &&
    record.request.body.name === 'Activity Six Customer');
  assert.equal(created?.response.status, 201);
  const customerId = created.response.body.id;
  const credit = browser.find(record => record.request.path === '/api/khata/entries' && record.request.method === 'POST' &&
    record.request.body.customerId === customerId && record.request.body.note === 'Activity 6 credit demonstration');
  assert.equal(credit?.response.status, 201);
  assert.equal(credit.response.body.balance, 500);
  const signedIn = await call('Module follow-up login', '/api/auth/login', { method: 'POST',
    body: { email: 'shopowner@dukaansaathi.pk', password: 'Shop@12345' } });
  assert.equal(signedIn.status, 200);
  const token = signedIn.body.token;
  // Idempotent evidence regeneration: do not append a second demonstration payment.
  let ledger = await call('Retrieve saved credit', '/api/khata/customers/' + customerId + '/entries', { token });
  assert.equal(ledger.status, 200);
  let payment = ledger.body.entries.find(entry => entry.note === 'Activity 6 API payment verification');
  if (!payment) {
    const submitted = await call('Submit payment through API', '/api/khata/entries', { token, method: 'POST',
      body: { customerId, type: 'payment', amount: 125, note: 'Activity 6 API payment verification' } });
    assert.equal(submitted.status, 201);
    payment = submitted.body.entry;
  }
  ledger = await call('Retrieve saved credit and payment', '/api/khata/customers/' + customerId + '/entries', { token });
  assert.equal(ledger.status, 200);
  assert.equal(ledger.body.balance, 375);
  assert.equal(ledger.body.entries.length, 2);
  const filename = path.join(root, 'tmp/activity6/evidence.db');
  const db = openDb(filename);
  let proof;
  try {
    const selected = db.prepare('SELECT id,name,status FROM shops WHERE id = ?').get(shopId);
    assert.equal(selected.status, 'Active');
    assert.equal(db.prepare('SELECT name FROM customers WHERE id = ? AND shop_id = ?').get(customerId, 1).name, 'Activity Six Customer');
    const saved = db.prepare('SELECT type,amount,note FROM khata_entries WHERE customer_id = ? ORDER BY id').all(customerId);
    assert.deepEqual(saved.map(entry => [entry.type, entry.amount]), [['credit', 500], ['payment', 125]]);
    const hashes = db.prepare('SELECT password_hash FROM users').all();
    assert.ok(hashes.every(row => /^\$2[aby]\$12\$/.test(row.password_hash)));
    const integrity = db.prepare('PRAGMA integrity_check').get();
    assert.equal(Object.values(integrity)[0], 'ok');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.equal(verifyAudit(db).valid, true);
    proof = { database: 'SQLite', driver: db.constructor.name,
      isolatedDatabase: 'tmp/activity6/evidence.db', openedAgainThroughSeparateConnection: true,
      registeredShop: selected, customer: { id: customerId, name: 'Activity Six Customer', shopId: 1 },
      storedLedger: saved, computedBalance: ledger.body.balance,
      passwordStorage: { allStoredAsBcryptCost12: true, numberOfUsersChecked: hashes.length, plaintextHashesOrPasswordsIncluded: false },
      integrityCheck: 'ok', foreignKeyViolations: 0, auditChainValid: true,
      demonstrationMethod: { registrationApprovalPublication: 'Browser frontend -> actual API -> SQLite',
        customerCreationCredit: 'Browser frontend -> actual API -> SQLite',
        paymentAndFinalRetrieval: 'HTTP API checks plus independent SQLite read; no final payment browser capture' }
    };
  } finally { db.close(); }
  fs.writeFileSync(path.join(root, 'evidence/activity6-database-proof.json'), JSON.stringify(proof, null, 2) + '\n');
  fs.writeFileSync(path.join(root, 'evidence/activity6-module-results.json'), JSON.stringify({
    verificationDate: '2026-11-27',
    mubeen: { shopId, submittedStatus: 'Pending', approvedStatus: 'Active', publicListingRetrieved: true },
    ahmad: { customerId, credit: 500, payment: 125, finalBalance: 375, ledgerRetrieved: true },
    storedThroughFrontendConfirmedByRecordedRequests: true,
    reconnectedDatabaseReadPassed: true,
    browserCaptureLimitation: 'Browser control stopped during payment selection because the active URL could not be verified. The payment and final retrieval were verified through HTTP and SQLite, not a subsequent browser capture.'
  }, null, 2) + '\n');
  console.log('Both module insert/retrieve flows verified; browser credit 500 - API payment 125 = stored balance 375.');
  console.log('Separate SQLite connection verified persistence, bcrypt hashes, integrity, foreign keys, and the audit chain.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
