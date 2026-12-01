const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { rankComponents, riskComponents, dependencyModels, dependencyMatrix, dependencyEdges } = require('../js/assessment-model');
const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
function testTotals(relative) {
  const output = read(relative);
  const value = label => Number(output.match(new RegExp('(?:ℹ|#) ' + label + ' (\\d+)'))?.[1]);
  const totals = { tests: value('tests'), passed: value('pass'), failed: value('fail') };
  assert.equal(totals.tests, 41, relative);
  assert.equal(totals.passed, 41, relative);
  assert.equal(totals.failed, 0, relative);
  return totals;
}
const workingCopy = testTotals('evidence/tests-output.txt');
const extractedSubmission = testTotals('evidence/final-clean-install-tests-output.txt');
assert.match(read('evidence/final-clean-install-output.txt'), /added \d+ packages/);
const api = JSON.parse(read('evidence/activity6-api-checks.json'));
assert.equal(api.passed, 19);
assert.equal(api.failed, 0);
const database = JSON.parse(read('evidence/activity6-database-proof.json'));
assert.equal(database.computedBalance, 375);
assert.equal(database.integrityCheck, 'ok');
assert.equal(database.foreignKeyViolations, 0);
assert.equal(database.auditChainValid, true);
const images = [
  'DukaanSaathi_Activity_PDFs/Activity6_Screenshots/06-ahmad-customer-created.jpg',
  'DukaanSaathi_Activity_PDFs/Activity6_Screenshots/02-mubeen-admin-queue.jpg',
  'DukaanSaathi_Activity_PDFs/Activity5_Screenshots/09-xss-literal-text.jpg',
  'DukaanSaathi_Activity_PDFs/Activity5_Screenshots/06-file-oversized.jpg'
].map(relative => {
  const bytes = fs.readFileSync(path.join(root, relative));
  assert.equal(bytes.subarray(0, 2).toString('hex'), 'ffd8');
  return { path: relative, sha256: createHash('sha256').update(bytes).digest('hex') };
});
const activityMap = [
  { finalNumber: 1, topic: 'Hosted frontend and connected pages', file: 'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity1.pdf', notes: 'Historical public prototype; unguided teammate test not recorded.' },
  { finalNumber: 2, topic: 'Role-based prototype', file: 'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity2.md' },
  { finalNumber: 3, topic: 'Separate modules and integration', file: 'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity3.pdf' },
  { finalNumber: 4, topic: 'Individual dependency mapping', file: 'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity4.md' },
  { finalNumber: 5, topic: 'WSES assessment and rankings', file: 'docs/activities/WSES.md', interface: 'admin-assessment.html' },
  { finalNumber: 6, topic: 'Secure coding (supplied Activity 5)', file: 'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity5.pdf' },
  { finalNumber: 7, topic: 'Backend integration (supplied Activity 6)', file: 'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity6.pdf' }
];
activityMap.forEach(activity => assert.ok(fs.existsSync(path.join(root, activity.file)), activity.file));
const memberResponsibilities = [
  { name: 'Ahmad Abdullah', id: '23F-3027', module: 'Digital Khata and complementary directory experience',
    responsibilities: [
      ['Frontend module', 'Customer creation, search/filter, ledger drawer, and two-step credit/payment entry.'],
      ['Backend operations', 'Shop-scoped customer insertion, entry append, ledger retrieval, summary and collections.'],
      ['Data and integrity', 'Customer/ledger relationships, calculated balances, append-only history and transactional audit events.'],
      ['Security scope', 'Owner role, cross-shop isolation, amount/name/phone checks, masked contacts and audited reveal.'],
      ['Architecture and assessment', 'Separate Khata dependency table, matrix, directed graph, failure paths and WSES review scope.'],
      ['Integration and verification', 'Owner dashboard/Khata integration, persistence and access-control cases, module explanation and evidence review.']
    ] },
  { name: 'Muhammad Mubeen', id: '23F-3055', module: 'Shop registration, approval and directory publication',
    responsibilities: [
      ['Frontend module', 'Shop application form, validation feedback, Pending status and administrator queue actions.'],
      ['Backend operations', 'Registration insertion, application retrieval, status updates and Active-only public listing.'],
      ['Data and integrity', 'User/shop relationships, unique applications, transactional status changes and audit events.'],
      ['Security scope', 'Password hashing, registration validation/limits, admin role checks and masked owner information.'],
      ['Architecture and assessment', 'Separate registration dependency table, matrix, directed graph, failure paths and WSES review scope.'],
      ['Integration and verification', 'Registration/approval/publication integration, authentication and denial cases, module explanation and evidence review.']
    ] }
];
assert.equal(memberResponsibilities[0].responsibilities.length, memberResponsibilities[1].responsibilities.length);
const result = {
  verificationDate: '2026-11-27', runtime: process.version,
  workingCopy, extractedSubmission,
  cleanInstall: { command: 'npm ci --offline --ignore-scripts --no-audit --no-fund',
    environment: 'Cached npm dependencies; Node.js built-in SQLite fallback',
    source: 'Fresh extraction of the member submission built from the final test source.' },
  apiChecks: { passed: 19, failed: 0, recordedIn: 'evidence/activity6-api-checks.json' },
  persistence: { credit: 500, payment: 125, balance: 375, separateConnectionVerified: true,
    sqliteIntegrity: 'ok', foreignKeyViolations: 0, auditChainValid: true },
  wsesRanking: rankComponents(riskComponents).map(({name,rank,total,scores}) => ({name,rank,total,scores})),
  dependencies: Object.fromEntries(Object.entries(dependencyModels).map(([member,model]) => [member, {
    components: model.components.length, matrix: dependencyMatrix(model.components), edges: dependencyEdges(model.components).length
  }])),
  memberResponsibilities, activityMap, screenshots: images,
  limits: [
    'The Activity 1 unguided teammate test is not recorded.',
    'Individual classroom authorship, attendance and personal demonstration are not established by technical evidence.',
    'Equal responsibility categories document scope allocation rather than measured coding time or verified 50/50 authorship.',
    'The final integrated application is verified locally; the existing hosted URL serves the earlier frontend.',
    'Activity 6 final payment/retrieval is API/database evidence after browser capture stopped during payment selection.',
    'A full responsive visual regression and production deployment hardening are outside the recorded checks.',
    'MFA enrollment, automatic password reset delivery, staff/customer ledger accounts and payment gateway/billing are roadmap items.'
  ]
};
fs.writeFileSync(path.join(root, 'evidence/final-verification.json'), JSON.stringify(result, null, 2) + '\n');
console.log('Final evidence verified: 41/41 working-copy tests, 41/41 clean-extraction tests, 19 API checks, two six-component models and equal member responsibility categories.');
