const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { randomUUID, randomBytes, webcrypto } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM, VirtualConsole } = require('jsdom');
const { createApp } = require('../server/app');
const { setupDb } = require('../db/setup');
const { openDb } = require('../server/db');
const root = path.join(__dirname, '..');
let db, server, base, temporary, owner, admin, bilal;

async function request(endpoint, { token, method = 'GET', body } = {}) {
  const response = await fetch(base + endpoint, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, body: await response.json() };
}

before(async () => {
  temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'dukaan-final-'));
  const filename = path.join(temporary, 'test.db');
  setupDb(filename);
  db = openDb(filename);
  server = createApp({ db, jwtSecret: randomBytes(48).toString('hex') }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
  async function login(email, password) {
    const result = await request('/api/auth/login', { method: 'POST', body: { email, password } });
    assert.equal(result.status, 200);
    return result.body;
  }
  owner = await login('shopowner@dukaansaathi.pk', 'Shop@12345');
  admin = await login('admin@dukaansaathi.pk', 'Admin@12345');
  bilal = await login('bilal@dukaansaathi.pk', 'Bilal@12345');
});

after(async () => {
  await new Promise(resolve => {
    server.close(resolve);
    server.closeIdleConnections();
  });
  db.close();
  fs.rmSync(temporary, { recursive: true, force: true });
});

test('Final logout revokes a copied JWT at the server', async () => {
  const signedIn = await request('/api/auth/login', { method: 'POST',
    body: { email: 'shopowner@dukaansaathi.pk', password: 'Shop@12345' } });
  const token = signedIn.body.token;
  assert.equal((await request('/api/auth/logout', { token, method: 'POST' })).status, 200);
  assert.equal((await request('/api/auth/me', { token })).status, 401);
  assert.equal((await request('/api/auth/me', { token: owner.token })).status, 200);
});

test('Final catalog CRUD persists and enforces shop and admin boundaries', async () => {
  const body = { name: '  Test   product  ', category: 'Grocery', price: 250, stock: 5, minStock: 2 };
  const result = await request('/api/inventory/products', { token: owner.token, method: 'POST', body });
  assert.equal(result.status, 201);
  assert.equal(result.body.name, 'Test product');
  const product = result.body;
  assert.equal((await request('/api/inventory/products/' + product.id, { token: bilal.token,
    method: 'PATCH', body: { ...body, version: product.version } })).status, 404);
  assert.equal((await request('/api/inventory/products', { token: admin.token })).status, 403);
  const changed = await request('/api/inventory/products/' + product.id, { token: owner.token,
    method: 'PATCH', body: { ...body, stock: 8, version: product.version } });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.stock, 8);
  assert.equal((await request('/api/inventory/products/' + product.id, { token: owner.token,
    method: 'PATCH', body: { ...body, version: product.version } })).status, 409);
  assert.equal((await request('/api/inventory/products/' + product.id, { token: owner.token, method: 'DELETE' })).status, 200);
});

test('Final COD checkout reserves stock once, cancels once, and tracks without PII', async () => {
  const catalog = await request('/api/shops/1/catalog');
  const product = catalog.body.products[0];
  const body = { customerName: 'Order Test', phone: '03001234567', address: 'Main Bazaar 12',
    items: [{ productId: product.id, quantity: 1 }], requestId: randomUUID() };
  const first = await request('/api/shops/1/orders', { method: 'POST', body });
  assert.equal(first.status, 201);
  const retry = await request('/api/shops/1/orders', { method: 'POST', body });
  assert.equal(retry.body.id, first.body.id);
  assert.equal(db.prepare('SELECT stock FROM products WHERE id = ?').get(product.id).stock, product.stock - 1);
  const id = first.body.id;
  assert.equal((await request('/api/orders/' + id + '/status', { token: bilal.token,
    method: 'PATCH', body: { status: 'Confirmed' } })).status, 404);
  assert.equal((await request('/api/orders/' + id + '/status', { token: owner.token,
    method: 'PATCH', body: { status: 'Delivered' } })).status, 409);
  for (let i = 0; i < 2; i++) {
    assert.equal((await request('/api/orders/' + id + '/status', { token: owner.token,
      method: 'PATCH', body: { status: 'Cancelled' } })).status, 200);
  }
  assert.equal(db.prepare('SELECT stock FROM products WHERE id = ?').get(product.id).stock, product.stock);
  const tracked = await request('/api/orders/track', { method: 'POST', body: { receipt: first.body.receipt } });
  assert.equal(tracked.body.status, 'Cancelled');
  for (const key of ['phone', 'address', 'customerName']) assert.ok(!(key in tracked.body));
  assert.equal((await request('/api/shops/1/orders', { method: 'POST',
    body: { ...body, requestId: randomUUID(), items: [{ productId: product.id, quantity: 100 }] } })).status, 409);
});

test('Final plans and disputes are persistent and cannot alter a ledger', async () => {
  const original = db.prepare('SELECT COUNT(*) AS count FROM khata_entries').get().count;
  const opened = await request('/api/disputes', { token: owner.token, method: 'POST',
    body: { type: 'Khata concern', description: 'Please review this demonstration concern.' } });
  assert.equal(opened.status, 201);
  const listed = await request('/api/admin/disputes', { token: admin.token });
  const item = listed.body.find(row => row.id === opened.body.id);
  assert.ok(item);
  const missing = await request('/api/admin/disputes/' + item.id, { token: admin.token,
    method: 'PATCH', body: { status: 'Resolved', resolution: '' } });
  assert.equal(missing.status, 400);
  assert.equal((await request('/api/admin/disputes/' + item.id, { token: admin.token,
    method: 'PATCH', body: { status: 'Resolved', resolution: 'Reviewed and explained the stored records.' } })).status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM khata_entries').get().count, original);
  assert.equal((await request('/api/admin/plans/free', { token: owner.token,
    method: 'PATCH', body: { price: 0, staffLimit: 1 } })).status, 403);
  assert.equal((await request('/api/admin/plans/standard', { token: admin.token,
    method: 'PATCH', body: { price: 1600, staffLimit: 3 } })).status, 200);
  assert.equal(db.prepare('SELECT price FROM plans WHERE id = ?').get('standard').price, 1600);
  const audit = await request('/api/admin/audit', { token: admin.token });
  assert.equal(audit.body.verification.valid, true);
  assert.ok(!JSON.stringify(audit.body.entries).includes('Please review this demonstration'));
});

function localDom(filename, token) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => {
    if (!error.message.includes('navigation')) errors.push(error);
  });
  const dom = new JSDOM(fs.readFileSync(path.join(root, filename), 'utf8'), {
    url: base + '/' + filename, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole
  });
  dom.window.fetch = (url, options) => fetch(new URL(url, base), options);
  if (token) dom.window.sessionStorage.setItem('ds-token', token);
  dom.window.TextEncoder = TextEncoder;
  dom.window.TextDecoder = TextDecoder;
  dom.window.structuredClone = structuredClone;
  Object.defineProperty(dom.window.crypto, 'subtle', { value: webcrypto.subtle });
  dom.window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {} });
  dom.window.scrollTo = () => {};
  const scripts = [...dom.window.document.scripts];
  for (const script of scripts) {
    const source = script.getAttribute('src');
    new vm.Script(source ? fs.readFileSync(path.join(root, source), 'utf8') : script.textContent,
      { filename: source || filename }).runInContext(dom.getInternalVMContext());
  }
  return { dom, errors };
}

async function waitFor(condition) {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for frontend operation');
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

test('Final registration DOM integrates strength, validation, files, and actual API persistence', async () => {
  const { dom, errors } = localDom('register-shop.html');
  const { window } = dom;
  const doc = window.document;
  try {
    await new Promise(resolve => setTimeout(resolve, 30));
    const input = (id, value) => {
      doc.getElementById(id).value = value;
      doc.getElementById(id).dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    for (const [value, level] of [['short', 'Weak'], ['Abcdef12', 'Moderate'], ['Abcdef123456789!', 'Strong']]) {
      input('reg-password', value);
      assert.ok(doc.getElementById('reg-password-strength').textContent.includes(level));
    }
    input('reg-owner', 'Final Owner');
    input('reg-phone', '03001234567');
    input('reg-address', '  Main   Bazaar  ');
    input('reg-email', 'dom-test@example.test');
    input('reg-confirm-password', 'Abcdef123456789!');
    doc.getElementById('reg-terms').checked = true;
    const form = doc.getElementById('shop-registration-form');
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    input('reg-shop-name', '   ');
    submit();
    assert.ok(doc.getElementById('shop-name-error').textContent);
    const file = doc.getElementById('reg-file-upload');
    const fileCases = [
      ['bad.exe.png', 'image/png', 10, 'Unsupported'],
      ['large.pdf', 'application/pdf', 3 * 1024 * 1024, 'larger'],
      ['empty.png', 'image/png', 0, 'non-empty'],
      ['mismatch.png', 'application/pdf', 10, 'Unsupported'],
      ['valid.PNG', 'image/png', 10, 'Checked locally']
    ];
    for (const [name, type, size, message] of fileCases) {
      Object.defineProperty(file, 'files', { configurable: true, value: [new window.File([new Uint8Array(size)], name, { type })] });
      file.dispatchEvent(new window.Event('change'));
      assert.ok(doc.getElementById('file-name-display').textContent.includes(message));
    }
    input('reg-shop-name', '  DOM   Store  ');
    submit();
    await waitFor(() => doc.getElementById('pending-list-container').textContent.includes('Pending'));
    assert.equal(db.prepare('SELECT name FROM shops WHERE name = ?').get('DOM Store').name, 'DOM Store');
    assert.equal(doc.getElementById('reg-address').value, '');
    assert.equal(doc.getElementById('reg-password').value, '');
    assert.equal(doc.getElementById('reg-confirm-password').value, '');
    assert.equal(window.localStorage.length, 0);
    assert.equal(window.sessionStorage.length, 0);
    assert.deepEqual(errors, []);
  } finally {
    window.close();
  }
});

test('Final directory renders stored HTML attack strings as text', async () => {
  const payload = '<img src=x onerror=alert(1)>';
  const shop = db.prepare("SELECT id FROM shops WHERE status = 'Active' ORDER BY id DESC LIMIT 1").get();
  db.prepare('UPDATE shops SET description = ? WHERE id = ?').run(payload, shop.id);
  const { dom, errors } = localDom('browse-shops.html');
  try {
    await waitFor(() => dom.window.document.getElementById('shops-grid').children.length > 0);
    const button = dom.window.document.querySelector('.btn-view-dukaan');
    button.click();
    assert.equal(dom.window.document.getElementById('modal-shop-description').textContent, payload);
    assert.equal(dom.window.document.querySelectorAll('#modal-shop-description img').length, 0);
    assert.deepEqual(errors, []);
  } finally {
    dom.window.close();
  }
});

test('Final customer form rejects invalid input before POST and normalizes a valid submission', async () => {
  const { dom, errors } = localDom('app-khata.html', owner.token);
  const doc = dom.window.document;
  let posts = 0;
  const originalFetch = dom.window.fetch;
  dom.window.fetch = (url, options) => {
    if (String(url).endsWith('/api/khata/customers') && options?.method === 'POST') posts++;
    return originalFetch(url, options);
  };
  try {
    await waitFor(() => doc.querySelectorAll('#khata-tbody tr').length > 0 && !doc.getElementById('btn-open-new-customer').disabled);
    doc.getElementById('btn-open-new-customer').click();
    const submit = () => doc.getElementById('new-customer-form').dispatchEvent(
      new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    for (const [name, phone, errorId] of [
      ['   ', '03001234567', 'customer-name-error'],
      ['A', '03001234567', 'customer-name-error'],
      ['A'.repeat(51), '03001234567', 'customer-name-error'],
      ['<img src=x onerror=alert(1)>', '03001234567', 'customer-name-error'],
      ['Valid Name', '', 'customer-phone-error'],
      ['Valid Name', 'not-a-number', 'customer-phone-error']
    ]) {
      doc.getElementById('customer-name').value = name;
      doc.getElementById('customer-phone').value = phone;
      submit();
      assert.ok(!doc.getElementById(errorId).classList.contains('hidden'));
      assert.ok(doc.getElementById(errorId).textContent);
      assert.equal(posts, 0);
    }
    doc.getElementById('customer-name').value = '  Secure   Customer  ';
    doc.getElementById('customer-phone').value = ' 03001234567 ';
    submit();
    await waitFor(() => !doc.getElementById('btn-save-customer').disabled &&
      !doc.getElementById('modal-customer-backdrop').classList.contains('modal-backdrop--open'));
    assert.equal(posts, 1);
    assert.ok(db.prepare('SELECT id FROM customers WHERE shop_id = ? AND name = ?').get(1, 'Secure Customer'));
    assert.equal(doc.getElementById('customer-name').value, 'Secure Customer');
    assert.equal(doc.getElementById('customer-phone').value, '03001234567');
    assert.ok(doc.getElementById('khata-tbody').textContent.includes('Secure Customer'));
    assert.deepEqual(errors, []);
  } finally {
    dom.window.close();
  }
});

test('Final protected Khata form stores entries and reloads them from the API', async () => {
  let dom = localDom('app-khata.html', owner.token).dom;
  try {
    let doc = dom.window.document;
    await waitFor(() => doc.querySelectorAll('#khata-tbody tr').length > 0);
    doc.getElementById('btn-open-new-entry').click();
    doc.getElementById('entry-amount').value = '321';
    doc.getElementById('entry-note').value = '  Final   DOM ledger  ';
    doc.getElementById('btn-entry-next-confirm').click();
    doc.getElementById('btn-entry-next-confirm').click();
    // Saving closes the modal before the follow-up customer refresh completes.
    // Keep this DOM alive until the handler finishes before simulating a reload.
    await waitFor(() => !doc.getElementById('modal-entry-backdrop').classList.contains('modal-backdrop--open') &&
      !doc.getElementById('btn-entry-next-confirm').disabled);
    assert.ok(db.prepare('SELECT id FROM khata_entries WHERE note = ? AND shop_id = ?').get('Final DOM ledger', 1));
    dom.window.close();
    dom = localDom('app-khata.html', owner.token).dom;
    doc = dom.window.document;
    await waitFor(() => doc.querySelectorAll('#khata-tbody tr').length > 0);
    [...doc.querySelectorAll('#khata-tbody tr')].find(row => row.textContent.includes('Ahmed Raza')).click();
    await waitFor(() => doc.getElementById('drawer-timeline').textContent.includes('Final DOM ledger'));
    assert.ok(!doc.getElementById('drawer-phone').textContent.includes('1234545'));
  } finally {
    dom.window.close();
  }
});

test('Final frontend logout removes sensitive temporary state and preserves only the theme', async () => {
  const signedIn = await request('/api/auth/login', { method: 'POST',
    body: { email: 'shopowner@dukaansaathi.pk', password: 'Shop@12345' } });
  assert.equal(signedIn.status, 200);
  const { dom, errors } = localDom('app-khata.html', signedIn.body.token);
  const { window } = dom;
  const doc = window.document;
  try {
    await waitFor(() => doc.querySelectorAll('#khata-tbody tr').length > 0 && !doc.getElementById('btn-open-new-customer').disabled);
    const profile = JSON.parse(window.sessionStorage.getItem('ds_session_user'));
    assert.deepEqual(Object.keys(profile).sort(), ['name', 'role']);
    const storedValues = [...Object.values(window.localStorage), ...Object.values(window.sessionStorage)];
    assert.ok(storedValues.every(value => !value.includes('Shop@12345') && !value.includes('password_hash')));
    doc.querySelector('#khata-tbody tr').click();
    await waitFor(() => !doc.getElementById('drawer-timeline').textContent.includes('Loading entries'));
    doc.getElementById('btn-open-new-entry').click();
    doc.getElementById('entry-note').value = 'Temporary private note';
    assert.ok(doc.getElementById('entry-customer-select').options.length > 0);
    window.localStorage.setItem('ds-theme', 'dark');
    window.localStorage.setItem('ds_legacy_contact', 'temporary fixture');
    window.sessionStorage.setItem('ds_temporary_contact', 'temporary fixture');
    await new vm.Script('DS_AUTH.logout()').runInContext(dom.getInternalVMContext());
    const result = {
      sessionStorageEntries: window.sessionStorage.length,
      localStorageKeys: Object.keys(window.localStorage),
      nonemptyInputs: [...doc.querySelectorAll('input, textarea')].filter(field => field.value).length,
      openSensitivePanels: doc.querySelectorAll('.drawer--open, .modal-backdrop--open').length,
      customerOptionsRetained: doc.getElementById('entry-customer-select').options.length,
      customerNameRetained: Boolean(doc.getElementById('drawer-name').textContent),
      customerPhoneRetained: Boolean(doc.getElementById('drawer-phone').textContent)
    };
    assert.deepEqual(result, { sessionStorageEntries: 0, localStorageKeys: ['ds-theme'], nonemptyInputs: 0,
      openSensitivePanels: 0, customerOptionsRetained: 0, customerNameRetained: false, customerPhoneRetained: false });
    assert.equal((await request('/api/auth/me', { token: signedIn.body.token })).status, 401);
    assert.deepEqual(errors, []);
    console.log('ACTIVITY5_LOGOUT_CHECK ' + JSON.stringify(result));
  } finally {
    window.close();
  }
});

test('Final assessment DOM switches member dependency models and recalculates and resets rankings', async () => {
  const { dom, errors } = localDom('admin-assessment.html', admin.token);
  const { window } = dom;
  const doc = window.document;
  const change = (field, value) => {
    field.value = value;
    field.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  try {
    await waitFor(() => doc.querySelectorAll('#exposure-ranking tr').length === 8);
    assert.equal(doc.getElementById('score-authentication').textContent, '30');
    assert.equal(doc.querySelectorAll('#dependency-matrix tbody tr').length, 6);
    assert.equal(doc.querySelectorAll('#dependency-graph svg g').length, 6);
    change(doc.getElementById('dependency-module'), 'ahmad');
    assert.ok(doc.getElementById('dependency-components').textContent.includes('Khata page'));
    assert.ok(doc.getElementById('dependency-edges').textContent.includes('C1 → C4'));
    change(doc.getElementById('failed-component'), 'C4');
    assert.match(doc.getElementById('failure-impact').textContent, /C1, C2, C3/);
    assert.ok(doc.getElementById('failure-impact').textContent.includes('None') ||
      doc.getElementById('failure-impact').textContent.includes('none'));
    const complexity = doc.querySelector('select[aria-label="Authentication API Complexity"]');
    change(complexity, '5');
    assert.equal(doc.getElementById('score-authentication').textContent, '32');
    assert.ok(doc.getElementById('exposure-priority').textContent.includes('(32)'));
    assert.equal(doc.querySelector('#exposure-ranking tr td').textContent, '1');
    doc.getElementById('reset-scores').click();
    assert.equal(doc.getElementById('score-authentication').textContent, '30');
    assert.equal(doc.querySelector('select[aria-label="Authentication API Complexity"]').value, '3');
    assert.equal(window.localStorage.length, 0);
    assert.deepEqual(errors, []);
  } finally { window.close(); }
});

test('Final audit failure rolls back mutations while read-only public directory stays available', async () => {
  const customersBefore = db.prepare('SELECT COUNT(*) AS total FROM customers').get().total;
  const entriesBefore = db.prepare('SELECT COUNT(*) AS total FROM khata_entries').get().total;
  const shopsBefore = db.prepare('SELECT COUNT(*) AS total FROM shops').get().total;
  const customerId = db.prepare('SELECT id FROM customers WHERE shop_id = 1 ORDER BY id LIMIT 1').get().id;
  db.exec(`CREATE TRIGGER final_test_audit_failure BEFORE INSERT ON audit_log
    WHEN NEW.action IN ('CUSTOMER_CREATED','KHATA_ENTRY_CREATED','SHOP_REGISTERED','SHOP_STATUS_CHANGED')
    BEGIN SELECT RAISE(ABORT, 'Simulated audit insert failure'); END;`);
  try {
    const results = [
      await request('/api/khata/customers', { token: owner.token, method: 'POST', body: { name: 'Rollback Customer', phone: '03001234567' } }),
      await request('/api/khata/entries', { token: owner.token, method: 'POST', body: { customerId, type: 'credit', amount: 10, note: 'Rollback fixture' } }),
      await request('/api/shops/register', { method: 'POST', body: { ownerName: 'Rollback Owner', email: 'rollback@example.test',
        mobile: '03001234567', shopName: 'Rollback Shop', category: 'General Store', city: 'Multan', address: '1 Test Bazaar', password: 'Rollback@12345' } }),
      await request('/api/admin/shops/1/status', { token: admin.token, method: 'PATCH', body: { status: 'Suspended' } })
    ];
    for (const result of results) {
      assert.equal(result.status, 500);
      assert.deepEqual(result.body, { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
    }
    assert.equal(db.prepare('SELECT COUNT(*) AS total FROM customers').get().total, customersBefore);
    assert.equal(db.prepare('SELECT COUNT(*) AS total FROM khata_entries').get().total, entriesBefore);
    assert.equal(db.prepare('SELECT COUNT(*) AS total FROM shops').get().total, shopsBefore);
    assert.equal(db.prepare('SELECT status FROM shops WHERE id = 1').get().status, 'Active');
    assert.equal((await request('/api/auth/me', { token: owner.token })).status, 200);
    assert.equal((await request('/api/shops/public')).status, 200);
  } finally { db.exec('DROP TRIGGER final_test_audit_failure'); }
});

test('Final protected pages initialize against real endpoints without script errors', async () => {
  const pages = [
    ['app-dashboard.html', owner.token], ['app-inventory.html', owner.token],
    ['app-orders.html', owner.token], ['app-reports.html', owner.token], ['app-disputes.html', owner.token],
    ['admin-dashboard.html', admin.token], ['admin-shops.html', admin.token],
    ['admin-audit.html', admin.token], ['admin-plans.html', admin.token],
    ['admin-disputes.html', admin.token], ['admin-security.html', admin.token],
    ['admin-assessment.html', admin.token]
  ];
  for (const [page, token] of pages) {
    const { dom, errors } = localDom(page, token);
    try {
      await waitFor(() => dom.window.document.documentElement.style.visibility !== 'hidden');
      await new Promise(resolve => setTimeout(resolve, 150));
      assert.deepEqual(errors.map(error => error.message), [], page);
    } finally {
      dom.window.close();
    }
  }
});
