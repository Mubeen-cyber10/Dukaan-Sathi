(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const page = location.pathname.split('/').pop();

  function node(tag, className = '', text = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  }

  function button(label, action, className = 'btn btn--outline btn--sm') {
    const element = node('button', className, label);
    element.type = 'button';
    element.addEventListener('click', () => action(element));
    return element;
  }

  function errorMessage(error) {
    return Object.values(error.fields || {})[0] || error.message;
  }

  function report(error) {
    if (error.status !== 401) showToast(errorMessage(error), 'danger');
  }

  async function run(control, action, errorTarget) {
    if (control.disabled) return;
    control.disabled = true;
    if (errorTarget) errorTarget.textContent = '';
    try {
      await action();
    } catch (error) {
      if (errorTarget) errorTarget.textContent = errorMessage(error);
      report(error);
    } finally {
      control.disabled = false;
    }
  }

  function caseCard(item) {
    const card = node('article', 'card');
    const heading = node('div', 'flex justify-between items-center gap-12 mb-12');
    heading.append(node('h2', 'font-bold text-lg', '#' + item.id + ' · ' + item.type),
      node('span', 'badge ' + (item.status === 'Resolved' ? 'badge--settled' : 'badge--warning'), item.status));
    card.append(heading);
    if (item.shopName) card.append(node('p', 'text-sm text-muted mb-8', item.shopName));
    card.append(node('p', 'text-sm mb-12', item.description), node('p', 'text-xs text-muted', item.createdAt));
    if (item.resolution) card.append(node('p', 'text-sm text-success mt-12', 'Resolution · ' + item.resolution));
    return card;
  }

  async function overview() {
    const [summary, shops, audit] = await Promise.all([
      apiFetch('/api/admin/summary'), apiFetch('/api/admin/shops'), DS_AUDIT.getChain()
    ]);
    byId('admin-greeting').textContent = 'Welcome, ' + DS_AUTH.getUser().name;
    for (const [id, key] of [['stat-shops-count', 'shops'], ['stat-pending-count', 'pending'],
      ['stat-subs-count', 'activeSubscriptions'], ['stat-disputes-count', 'openDisputes']]) {
      byId(id).textContent = summary[key];
    }
    const max = Math.max(1, ...summary.monthlySignups.map(item => item.total));
    byId('signup-chart').replaceChildren(...summary.monthlySignups.map(item => {
      const group = node('div', 'chart-bar-group');
      const bar = node('div', 'chart-bar');
      bar.style.height = Math.max(2, item.total / max * 100) + '%';
      bar.append(node('span', 'chart-tooltip', item.month + ' · ' + item.total + ' shops'));
      group.append(bar, node('span', 'text-xs text-muted', item.month));
      return group;
    }));
    const queue = shops.filter(shop => shop.status === 'Pending').concat(shops.filter(shop => shop.status !== 'Pending')).slice(0, 5);
    byId('shops-queue-list').replaceChildren(...queue.map(shop => {
      const item = node('a', 'flex justify-between gap-12 text-sm');
      item.href = 'admin-shops.html';
      item.append(node('span', 'font-bold', shop.name), node('span', 'badge', shop.status));
      return item;
    }));
    byId('admin-recent-activity').replaceChildren(...audit.entries.slice(-5).reverse().map(entry => {
      const item = node('div', 'text-sm');
      item.append(node('p', 'font-bold', entry.action), node('p', 'text-xs text-muted', entry.timestamp + ' · ' + entry.actor));
      return item;
    }));
    function showVerification(result) {
      byId('dashboard-integrity').textContent = result.message + ' · ' + result.count + ' records';
      byId('dashboard-integrity').className = 'text-sm mb-16 ' + (result.valid ? 'text-success' : 'text-danger');
      byId('latest-block-hash').textContent = result.latestHash || '';
    }
    showVerification(audit.verification);
    byId('btn-quick-verify').addEventListener('click', event => run(event.currentTarget, async () => {
      showVerification(await DS_AUDIT.verifyChain());
    }));
  }

  async function planPage() {
    let plans = [];
    let shops = [];
    let assignments = {};
    async function load() {
      [plans, shops, assignments] = await Promise.all([
        apiFetch('/api/admin/plans'), apiFetch('/api/admin/shops'), apiFetch('/api/admin/plan-assignments')
      ]);
      render();
    }
    function render() {
      byId('plans-grid').replaceChildren(...plans.map(plan => {
        const card = node('section', 'card');
        card.append(node('h2', 'font-bold text-xl mb-12', plan.name),
          node('p', 'text-3xl font-extrabold text-primary mb-8', formatMoney(plan.price)),
          node('p', 'text-xs text-muted mb-12', plan.price ? 'Per month' : 'Free'),
          node('p', 'text-sm mb-8', 'Staff quota · ' + plan.staffLimit),
          node('p', 'text-sm mb-16', 'Active assigned shops · ' + plan.activeSubscribers),
          button('Edit plan', () => {
            byId('edit-plan-id').value = plan.id;
            byId('edit-plan-price').value = plan.price;
            byId('edit-plan-staff').value = plan.staffLimit;
            byId('modal-plan-title').textContent = 'Edit ' + plan.name;
            byId('plan-error').textContent = '';
            byId('modal-plan-backdrop').classList.add('modal-backdrop--open');
          }));
        return card;
      }));
      byId('shop-plans-body').replaceChildren(...shops.map(shop => {
        const row = node('tr');
        const cell = node('td');
        const select = node('select', 'input');
        select.setAttribute('aria-label', 'Plan for ' + shop.name);
        for (const plan of plans) {
          const option = node('option', '', plan.name);
          option.value = plan.id;
          select.append(option);
        }
        select.value = assignments[shop.id] || 'free';
        cell.append(select);
        const action = node('td');
        action.append(button('Save assignment', control => run(control, async () => {
          await apiFetch('/api/admin/shops/' + shop.id + '/plan', { method: 'PATCH', body: { planId: select.value } });
          showToast('Shop plan assignment saved.', 'success');
          await load();
        })));
        row.append(node('td', 'font-bold', shop.name), node('td', '', shop.status), cell, action);
        return row;
      }));
    }
    function close() { byId('modal-plan-backdrop').classList.remove('modal-backdrop--open'); }
    for (const id of ['btn-close-plan-modal', 'btn-cancel-plan-modal']) byId(id).addEventListener('click', close);
    byId('plan-form').addEventListener('submit', event => {
      event.preventDefault();
      run(byId('btn-save-plan'), async () => {
        await apiFetch('/api/admin/plans/' + encodeURIComponent(byId('edit-plan-id').value), {
          method: 'PATCH', body: { price: byId('edit-plan-price').valueAsNumber, staffLimit: byId('edit-plan-staff').valueAsNumber }
        });
        close();
        showToast('Plan settings saved.', 'success');
        await load();
      }, byId('plan-error'));
    });
    await load();
  }

  async function disputesPage() {
    let cases = [];
    async function load() {
      cases = await apiFetch('/api/admin/disputes');
      render();
    }
    function render() {
      const filtered = cases.filter(item => byId('dispute-filter').value === 'all' || item.status === byId('dispute-filter').value);
      const cards = filtered.map(item => {
        const card = caseCard(item);
        if (item.status !== 'Resolved') card.append(button('Review case', () => {
          byId('arbitrate-dispute-id').value = item.id;
          byId('modal-dispute-title').textContent = 'Review case #' + item.id;
          byId('modal-dispute-summary').textContent = item.shopName + ' · ' + item.type;
          byId('modal-dispute-desc').textContent = item.description;
          byId('resolution-status').value = 'Under Review';
          byId('arbitration-notes').value = '';
          byId('dispute-error').textContent = '';
          byId('modal-dispute-backdrop').classList.add('modal-backdrop--open');
        }, 'btn btn--primary btn--sm mt-16'));
        return card;
      });
      byId('disputes-list').replaceChildren(...(cards.length ? cards : [node('p', 'card text-sm text-muted', 'No cases match this status.')]));
    }
    const close = () => byId('modal-dispute-backdrop').classList.remove('modal-backdrop--open');
    for (const id of ['btn-close-dispute-modal', 'btn-cancel-dispute']) byId(id).addEventListener('click', close);
    byId('dispute-filter').addEventListener('change', render);
    byId('dispute-resolution-form').addEventListener('submit', event => {
      event.preventDefault();
      run(byId('btn-resolve-confirm'), async () => {
        await apiFetch('/api/admin/disputes/' + byId('arbitrate-dispute-id').value, {
          method: 'PATCH', body: { status: byId('resolution-status').value, resolution: byId('arbitration-notes').value }
        });
        close();
        showToast('Case decision recorded.', 'success');
        await load();
      }, byId('dispute-error'));
    });
    await load();
  }

  async function supportPage() {
    const user = DS_AUTH.getUser();
    byId('support-topbar-user').textContent = user.name;
    byId('support-user-avatar').textContent = getInitials(user.name);
    byId('support-shop-name').textContent = (await apiFetch('/api/shops/mine')).name;
    async function load() {
      const cases = await apiFetch('/api/disputes');
      byId('support-cases').replaceChildren(...(cases.length ? cases.map(caseCard) : [node('p', 'card text-sm text-muted', 'No support cases submitted.')]));
    }
    byId('support-form').addEventListener('submit', event => {
      event.preventDefault();
      run(byId('support-submit'), async () => {
        await apiFetch('/api/disputes', { method: 'POST', body: {
          type: byId('support-type').value, description: byId('support-description').value
        } });
        byId('support-form').reset();
        showToast('Support case submitted.', 'success');
        await load();
      }, byId('support-error'));
    });
    await load();
  }

  async function auditPage() {
    let entries = [];
    let verification;
    let demonstration = false;
    function visibleEntries() {
      const query = byId('audit-search-input').value.trim().toLowerCase();
      const action = byId('audit-action-filter').value;
      return entries.filter(entry => (action === 'all' || entry.action === action) &&
        [entry.actor, entry.action, entry.details].some(value => value.toLowerCase().includes(query)));
    }
    function render() {
      const rows = visibleEntries().map(entry => {
        const row = node('tr');
        row.append(node('td', 'font-bold', '#' + entry.id), node('td', 'text-xs', entry.timestamp),
          node('td', 'text-sm', entry.actor + ' · ' + entry.role), node('td', 'text-xs', entry.action),
          node('td', 'text-sm', entry.details));
        for (const hash of [entry.prevHash, entry.hash]) {
          const cell = node('td');
          const code = node('code', 'text-xs', hash.slice(0, 12) + '…');
          code.title = hash;
          cell.append(code);
          row.append(cell);
        }
        return row;
      });
      if (!rows.length) {
        const row = node('tr');
        const cell = node('td', 'text-sm text-muted', 'No matching audit records.');
        cell.colSpan = 7;
        row.append(cell);
        rows.push(row);
      }
      byId('audit-chain-tbody').replaceChildren(...rows);
      byId('chain-status-badge').className = 'badge ' + (verification.valid ? 'badge--settled' : 'badge--due');
      byId('chain-status-badge').textContent = demonstration ? 'DEMONSTRATION COPY' : verification.valid ? 'STORED CHAIN VERIFIED' : 'INTEGRITY FAILURE';
      byId('chain-status-text').textContent = demonstration
        ? 'Changed metadata detected in a separately hashed demonstration copy. Stored data was not modified.'
        : verification.message + ' · ' + verification.count + ' records';
    }
    async function load() {
      const result = await DS_AUDIT.getChain();
      entries = result.entries;
      verification = result.verification;
      demonstration = false;
      const select = byId('audit-action-filter');
      const selected = select.value;
      const all = node('option', '', 'All actions');
      all.value = 'all';
      select.replaceChildren(all, ...[...new Set(entries.map(entry => entry.action))].sort().map(action => {
        const option = node('option', '', action);
        option.value = action;
        return option;
      }));
      select.value = [...select.options].some(option => option.value === selected) ? selected : 'all';
      render();
    }
    byId('audit-search-input').addEventListener('input', render);
    byId('audit-action-filter').addEventListener('change', render);
    for (const id of ['btn-verify-chain', 'btn-restore-chain']) {
      byId(id).addEventListener('click', event => run(event.currentTarget, load));
    }
    byId('btn-simulate-tamper').addEventListener('click', event => run(event.currentTarget, async () => {
      const stored = await DS_AUDIT.getChain();
      const result = await DS_AUDIT.demonstration(stored.entries);
      if (!result.entries.length) return showToast('No records available for the demonstration.', 'primary');
      entries = result.entries;
      verification = result;
      demonstration = true;
      byId('audit-search-input').value = '';
      byId('audit-action-filter').value = 'all';
      render();
    }));
    byId('btn-export-audit').addEventListener('click', () => {
      const quote = value => '"' + DS_VALIDATORS.neutralizeCsvCell(String(value)).replaceAll('"', '""') + '"';
      const rows = [['Record', 'Timestamp', 'Actor', 'Role', 'Action', 'Visible details', 'Hash'],
        ...visibleEntries().map(entry => [entry.id, entry.timestamp, entry.actor, entry.role, entry.action, entry.details, entry.hash])];
      const url = URL.createObjectURL(new Blob([rows.map(row => row.map(quote).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      const link = node('a');
      link.href = url;
      link.download = demonstration ? 'audit-demonstration.csv' : 'stored-audit-metadata.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    await load();
  }

  async function securityPage() {
    const controls = [
      ['Tenant isolation and authorization', 'Each protected API verifies an active account and the assigned role. Owner queries bind the shop ID obtained by the server.'],
      ['Passwords and signed sessions', 'bcrypt hashes protect passwords. Signed HS256 tokens expire and protected routes check the database session.'],
      ['Immutable financial history', 'SQLite triggers reject updates and deletes on khata entries and audit rows. A SHA-256 chain supports integrity verification.'],
      ['Validation and browser rendering', 'Server validators reject unknown fields and invalid input. Dynamic content is rendered as text.'],
      ['Login throttling', 'IP rate limits and account lockout slow repeated password attempts.'],
      ['Data minimization', 'Phones are masked in list responses. Private financial audit details stay outside the admin view.'],
      ['File selection', 'The optional document is screened locally for extension, MIME type and size. No document is uploaded.'],
      ['Recovery and transport', 'Database backups support recovery. HTTPS and filesystem access controls must be configured for hosted operation.']
    ];
    byId('security-controls').replaceChildren(...controls.map(([title, description]) => {
      const card = node('section', 'card');
      card.append(node('h2', 'font-bold text-lg mb-12', title), node('p', 'text-sm text-muted', description));
      return card;
    }));
    byId('btn-run-self-check').addEventListener('click', event => run(event.currentTarget, async () => {
      const results = [];
      const user = await apiFetch('/api/auth/me');
      results.push(['Current account', user.role === 'admin', 'The server returned an active admin account.']);
      const stored = JSON.parse(sessionStorage.getItem(AUTH_STORAGE_KEY) || '{}');
      results.push(['Browser profile', Object.keys(stored).every(key => ['name', 'role'].includes(key)), 'The stored profile contains only name and role. The token remains accessible to JavaScript.']);
      const integrity = await DS_AUDIT.verifyChain();
      results.push(['Stored audit chain', integrity.valid, integrity.message]);
      const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content;
      results.push(['Declared content policy', Boolean(policy?.includes("default-src 'self'")), 'The page declares a content policy. HTTP header verification belongs to the API test suite.']);
      let blocked = false;
      try { await apiFetch('/api/khata/customers'); } catch (error) { blocked = error.status === 403; }
      results.push(['Admin role boundary', blocked, 'A real request to the owner-only khata endpoint must receive 403.']);
      byId('self-check-results').replaceChildren(...results.map(([label, passed, detail]) => {
        const row = node('div');
        row.append(node('p', 'font-bold text-sm ' + (passed ? 'text-success' : 'text-danger'), label + ' · ' + (passed ? 'Passed' : 'Failed')),
          node('p', 'text-xs text-muted', detail));
        return row;
      }));
    }));
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!await DS_AUTH.ready) return;
    const user = DS_AUTH.getUser();
    if (byId('admin-user-display')) byId('admin-user-display').textContent = user.name;
    const initializers = {
      'admin-dashboard.html': overview, 'admin-plans.html': planPage,
      'admin-disputes.html': disputesPage, 'admin-audit.html': auditPage,
      'admin-security.html': securityPage, 'app-disputes.html': supportPage
    };
    try {
      await initializers[page]();
    } catch (error) {
      report(error);
      document.querySelector('.app-content').prepend(node('p', 'card text-danger mb-24', 'The page could not load its stored data. Reload to try again.'));
    }
  });
})();
