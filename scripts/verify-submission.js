const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const files = fs.readdirSync('submission').filter(name => name.endsWith('_Final_Project.zip'));
if (files.length !== 2) throw new Error('Expected both final member ZIPs');
for (const file of files) {
  const full = path.resolve('submission', file);
  const entries = execFileSync('tar', ['-tf', full], { encoding: 'utf8' }).trim().split(/\r?\n/);
  const top = file.slice(0, -4) + '/';
  const required = ['server/app.js', 'db/schema.sql', 'db/seed.js', 'db/dukaan-dump.sql',
    'docs/API_ENDPOINTS.md', 'evidence/api-evidence.md', 'evidence/tests-output.txt',
    'MY_MODULE/README.md', 'SUBMISSION_INDEX.md', 'DEMO_SCRIPT.md',
    'db/migrate.js', 'db/commerce.sql', 'db/admin.sql', 'db/session.sql',
    'docs/FINAL_PROJECT.md', 'docs/PROJECT_SCOPE.md',
    'docs/activities/ACTIVITY4_AHMAD.md', 'docs/activities/ACTIVITY4_MUBEEN.md', 'docs/activities/WSES.md',
    'admin-assessment.html', 'storefront.html',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity1.pdf',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity2.md',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity3.md',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity3.pdf',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity4.md',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity5.pdf',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiActivity6.pdf',
    'DukaanSaathi_Activity_PDFs/DukaanSaathiFinalActivity.pdf',
    'evidence/final-verification.json', 'evidence/final-clean-install-tests-output.txt',
    'evidence/final-clean-install-output.txt', 'scripts/verify-final-evidence.js',
    'evidence/activity6-api-checks.json', 'evidence/activity6-http-records.json',
    'evidence/activity6-module-results.json', 'evidence/activity6-database-proof.json',
    'evidence/activity6-evidence-manifest.json',
    'scripts/activity6-evidence-server.js', 'scripts/record-activity6-api.js',
    'scripts/verify-activity6-modules.js', 'scripts/verify-activity6-evidence.js',
    'evidence/activity5-security-checks.json', 'js/password_strength_helper.js',
    'scripts/activity5-evidence-server.js', 'scripts/verify-activity5-evidence.js',
    'DukaanSaathi_Activity_PDFs/Activity3_Screenshots/module1-registration-pending.jpg',
    'DukaanSaathi_Activity_PDFs/Activity3_Screenshots/module2-directory-filter.jpg',
    'DukaanSaathi_Activity_PDFs/Activity3_Screenshots/module2-khata-persisted-entry.jpg'];
  for (const name of ['01-registration-validation.jpg', '02-password-weak.jpg', '03-password-moderate.jpg',
    '04-password-strong.jpg', '05-file-unsupported.jpg', '06-file-oversized.jpg', '07-file-permitted.jpg',
    '08-registration-success.jpg', '09-xss-literal-text.jpg', '10-customer-invalid.jpg', '11-customer-valid.jpg',
    '12-sensitive-panel-before-logout.jpg', '13-logout-cleared.jpg']) {
    required.push('DukaanSaathi_Activity_PDFs/Activity5_Screenshots/' + name);
  }
  for (const name of required) if (!entries.includes(top + name)) throw new Error(file + ' missing ' + name);
  for (const name of ['01-mubeen-registration-pending.jpg', '02-mubeen-admin-queue.jpg',
    '03-mubeen-approved.jpg', '04-mubeen-publication.jpg', '05-owner-authorization-denied.jpg',
    '06-ahmad-customer-created.jpg', '07-ahmad-credit-review.jpg']) {
    if (!entries.includes(top + 'DukaanSaathi_Activity_PDFs/Activity6_Screenshots/' + name)) {
      throw new Error(file + ' missing Activity 6 screenshot ' + name);
    }
  }
  if (!entries.some(name => name.startsWith(top + 'db/backups/dukaan-backup-') && name.endsWith('.db'))) throw new Error(file + ' missing backup');
  for (const entry of entries) {
    if (!entry.startsWith(top)) throw new Error(file + ' has another root');
    const relative = entry.slice(top.length);
    if (relative === '.env' || relative.startsWith('.git/') || relative.startsWith('node_modules/') ||
        relative.startsWith('submission/') || relative.startsWith('tmp/') ||
        (relative.endsWith('.db') && !relative.startsWith('db/backups/dukaan-backup-'))) throw new Error(file + ' includes ' + relative);
  }
  console.log(file + ': ' + entries.length + ' entries, ' + fs.statSync(full).size + ' bytes, required paths present, exclusions verified');
}
