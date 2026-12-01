const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const api = load('evidence/activity6-api-checks.json');
const modules = load('evidence/activity6-module-results.json');
const database = load('evidence/activity6-database-proof.json');
const http = load('evidence/activity6-http-records.json');
const testOutput = fs.readFileSync(path.join(root, 'evidence/tests-output.txt'), 'utf8');
const fullSuitePassed = Number(testOutput.match(/(?:ℹ|#) pass (\d+)/)?.[1]);
assert.ok(fullSuitePassed >= 39);
assert.match(testOutput, /(?:ℹ|#) fail 0/);
assert.equal(api.passed, 19);
assert.equal(api.failed, 0);
assert.ok(api.results.every(result => result.passed && result.actualStatus === result.expectedStatus));
assert.equal(modules.mubeen.approvedStatus, 'Active');
assert.equal(modules.ahmad.finalBalance, 375);
assert.equal(database.openedAgainThroughSeparateConnection, true);
assert.equal(database.auditChainValid, true);
assert.equal(database.passwordStorage.allStoredAsBcryptCost12, true);
assert.equal(database.integrityCheck, 'ok');
assert.equal(database.foreignKeyViolations, 0);
for (const record of http.records) {
  if (record.request.body?.password !== undefined) assert.equal(record.request.body.password, '[redacted]');
  if (record.response.body?.token !== undefined) assert.equal(record.response.body.token, '[redacted]');
}
const images = [
  '01-mubeen-registration-pending.jpg', '02-mubeen-admin-queue.jpg', '03-mubeen-approved.jpg',
  '04-mubeen-publication.jpg', '05-owner-authorization-denied.jpg',
  '06-ahmad-customer-created.jpg', '07-ahmad-credit-review.jpg'
].map(name => {
  const bytes = fs.readFileSync(path.join(root, 'DukaanSaathi_Activity_PDFs/Activity6_Screenshots', name));
  assert.equal(bytes.subarray(0, 2).toString('hex'), 'ffd8', name);
  return { name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
});
fs.writeFileSync(path.join(root, 'evidence/activity6-evidence-manifest.json'), JSON.stringify({
  verificationDate: '2026-11-27', apiChecksPassed: api.passed, fullSuitePassed,
  screenshots: images, browserCaptureLimitation: modules.browserCaptureLimitation,
  actualHttpRecords: http.records.length, sensitiveCredentialsRedacted: true,
  persistence: { shopId: modules.mubeen.shopId, customerId: modules.ahmad.customerId,
    credit: 500, payment: 125, finalBalance: 375, independentlyReopenedDatabase: true }
}, null, 2) + '\n');
console.log('Activity 6 verified: 19 API checks; both module flows; reopened SQLite proof; seven JPEG screenshots; credentials redacted.');
