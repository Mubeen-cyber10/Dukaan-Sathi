const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const base = 'http://localhost:3001';
const results = [];
async function call(label, method, endpoint, expected, { token, body } = {}) {
  const response = await fetch(base + endpoint, { method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Evidence-Label': label,
      ...(token && { Authorization: 'Bearer ' + token }) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  assert.equal(response.status, expected, label + ': ' + JSON.stringify(data));
  results.push({ label, method, endpoint, expectedStatus: expected, actualStatus: response.status, passed: true });
  return data;
}
async function main() {
  const owner = await call('Owner login', 'POST', '/api/auth/login', 200,
    { body: { email: 'shopowner@dukaansaathi.pk', password: 'Shop@12345' } });
  assert.equal(jwt.decode(owner.token, { complete: true }).header.alg, 'HS256');
  const claims = jwt.decode(owner.token);
  assert.equal(claims.exp - claims.iat, 1800);
  assert.equal(claims.iss, 'dukaan-saathi');
  const admin = await call('Admin login', 'POST', '/api/auth/login', 200,
    { body: { email: 'admin@dukaansaathi.pk', password: 'Admin@12345' } });
  const bilal = await call('Second owner login', 'POST', '/api/auth/login', 200,
    { body: { email: 'bilal@dukaansaathi.pk', password: 'Bilal@12345' } });
  await call('Valid JWT', 'GET', '/api/auth/me', 200, { token: owner.token });
  await call('Missing JWT', 'GET', '/api/auth/me', 401);
  await call('Invalid JWT', 'GET', '/api/auth/me', 401, { token: 'not-a-valid-token' });
  const [header, , signature] = owner.token.split('.');
  const changed = Buffer.from(JSON.stringify({ ...claims, role: 'admin' })).toString('base64url');
  await call('Modified JWT', 'GET', '/api/auth/me', 401, { token: header + '.' + changed + '.' + signature });
  await call('Wrong password', 'POST', '/api/auth/login', 401,
    { body: { email: 'shopowner@dukaansaathi.pk', password: 'Wrong@12345' } });
  const initial = await call('Read active shop', 'GET', '/api/shops/mine', 200, { token: owner.token });
  await call('Owner denied approval', 'PATCH', '/api/admin/shops/' + initial.id + '/status', 403,
    { token: owner.token, body: { status: 'Suspended' } });
  const unchanged = await call('Denied approval unchanged', 'GET', '/api/shops/mine', 200, { token: owner.token });
  assert.equal(unchanged.status, initial.status);
  await call('Admin denied Khata', 'GET', '/api/khata/customers', 403, { token: admin.token });
  const other = await call('Read second shop customers', 'GET', '/api/khata/customers', 200, { token: bilal.token });
  await call('Cross-shop record denied', 'GET', '/api/khata/customers/' + other[0].id + '/entries', 404,
    { token: owner.token });
  const own = await call('Read owner customers', 'GET', '/api/khata/customers', 200, { token: owner.token });
  await call('Invalid amount rejected', 'POST', '/api/khata/entries', 400,
    { token: owner.token, body: { customerId: own[0].id, type: 'credit', amount: -5, note: '' } });
  await call('SQL injection rejected', 'POST', '/api/auth/login', 401,
    { body: { email: "' OR 1=1 --", password: 'Invalid@12345' } });
  await call('Logout', 'POST', '/api/auth/logout', 200, { token: owner.token });
  await call('Logout revokes JWT', 'GET', '/api/auth/me', 401, { token: owner.token });
  fs.writeFileSync(path.join(__dirname, '../evidence/activity6-api-checks.json'), JSON.stringify({
    verificationDate: '2026-11-27', base, passed: results.length, failed: 0,
    jwt: { algorithm: 'HS256', expiresInSeconds: 1800, issuer: claims.iss, rawTokenRecorded: false }, results
  }, null, 2) + '\n');
  console.log(results.length + ' Activity 6 live API checks passed; passwords and full JWTs are omitted from evidence.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
