const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'DukaanSaathi_Activity_PDFs', 'Activity5_Screenshots');
const names = [
  '01-registration-validation.jpg', '02-password-weak.jpg', '03-password-moderate.jpg',
  '04-password-strong.jpg', '05-file-unsupported.jpg', '06-file-oversized.jpg',
  '07-file-permitted.jpg', '08-registration-success.jpg', '09-xss-literal-text.jpg',
  '10-customer-invalid.jpg', '11-customer-valid.jpg', '12-sensitive-panel-before-logout.jpg',
  '13-logout-cleared.jpg'
];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const screenshots = names.map(name => {
  const bytes = fs.readFileSync(path.join(folder, name));
  assert.ok(bytes.length > 1000, name + ' is empty or incomplete');
  assert.equal(bytes[0], 0xff, name + ' is not JPEG');
  assert.equal(bytes[1], 0xd8, name + ' is not JPEG');
  return { name, bytes: bytes.length, sha256: sha256(bytes) };
});
const output = fs.readFileSync(path.join(root, 'evidence/tests-output.txt'), 'utf8');
const testCount = Number(output.match(/(?:ℹ|#) tests (\d+)/)?.[1]);
const passedCount = Number(output.match(/(?:ℹ|#) pass (\d+)/)?.[1]);
const failedCount = Number(output.match(/(?:ℹ|#) fail (\d+)/)?.[1]);
assert.ok(testCount >= 39);
assert.equal(passedCount, testCount);
assert.equal(failedCount, 0);
const logout = JSON.parse(output.match(/ACTIVITY5_LOGOUT_CHECK (\{[^\r\n]+\})/)[1]);
assert.equal(logout.sessionStorageEntries, 0);
assert.equal(logout.customerOptionsRetained, 0);
const report = {
  verificationDate: '2026-11-27',
  scope: 'Existing Dukaan Saathi source; screenshots use disposable data at localhost:3001.',
  automatedSuite: { tests: testCount, passed: passedCount, failed: failedCount, output: 'evidence/tests-output.txt' },
  logout,
  helper: { file: 'js/password_strength_helper.js', sha256: sha256(fs.readFileSync(path.join(root, 'js/password_strength_helper.js'))),
    implementationChanged: false, feedbackExamples: [
      { input: 'short', level: 'Weak', score: 0 },
      { input: 'Abcdef12', level: 'Moderate', score: 3 },
      { input: 'Abcdef123456789!', level: 'Strong', score: 5 }
    ] },
  browserXssObservation: { input: '<img src=x onerror=alert(1)> <script>alert(1)</script>',
    displayedLiterally: true, injectedImgOrScriptElements: 0, alertDialogOpened: false,
    screenshot: '09-xss-literal-text.jpg' },
  screenshots
};
fs.writeFileSync(path.join(root, 'evidence/activity5-security-checks.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Activity 5 evidence verified: 13 JPEG screenshots; ' + passedCount + '/' + testCount + ' tests; logout state cleared.');
