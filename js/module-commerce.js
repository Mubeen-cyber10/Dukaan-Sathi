(function () {
  'use strict';

  const page = location.pathname.split('/').pop();
  const byId = id => document.getElementById(id);
  const cart = new Map();
  let products = [];
  let editingProduct = null;
  let checkoutFingerprint = '';
  let checkoutId = '';
  let report = null;

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  function button(text, action, className = 'btn btn--outline btn--sm') {
    const node = element('button', text, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function errorMessage(error) {
    if (error.status === 401) return;
    showToast(Object.values(error.fields || {})[0] || error.message, 'danger');
  }

  function dateText(value) {
    return new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(new Date(value));
  }

  async function ownerHeader() {
    const user = DS_AUTH.getUser();
    document.querySelectorAll('[data-commerce-user]').forEach(node => { node.textContent = user.name; });
    document.querySelectorAll('[data-commerce-avatar]').forEach(node => { node.textContent = getInitials(user.name); });
    const shop = await apiFetch('/api/shops/mine');
    byId('commerce-shop-name').textContent = shop.name;
    byId('commerce-shop-location').textContent = shop.city + ' · Owner workspace';
    const storefront = byId('owner-storefront');
    if (storefront) storefront.href = 'storefront.html?shop=' + shop.id;
  }

  function tableEmpty(body, text, columns) {
    const row = element('tr');
    const cell = element('td', text, 'text-muted text-center');
    cell.colSpan = columns;
    cell.style.padding = '24px';
    row.append(cell);
    body.replaceChildren(row);
  }

  async function loadInventory() {
    products = await apiFetch('/api/inventory/products');
    const categories = [...new Set(products.map(product => product.category))].sort();
    const selected = byId('inv-cat-filter').value;
    const all = element('option', 'All categories');
    all.value = '';
    byId('inv-cat-filter').replaceChildren(all, ...categories.map(category => {
      const option = element('option', category);
      option.value = category;
      return option;
    }));
    byId('inv-cat-filter').value = categories.includes(selected) ? selected : '';
    renderInventory();
  }

  function renderInventory() {
    const query = byId('inv-search').value.trim().toLowerCase();
    const category = byId('inv-cat-filter').value;
    const rows = products.filter(product => product.name.toLowerCase().includes(query) && (!category || category === product.category));
    const body = byId('inv-tbody');
    if (!rows.length) return tableEmpty(body, 'No products match. Add a product to build your catalog.', 7);
    body.replaceChildren(...rows.map(product => {
      const row = element('tr');
      const today = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
      const expired = product.expiresOn && product.expiresOn < today;
      const status = expired ? 'Expired' : product.stock <= product.minStock ? 'Low stock' : 'In stock';
      const statusCell = element('td');
      statusCell.append(element('span', status, 'badge ' + (expired || product.stock <= product.minStock ? 'badge--due' : 'badge--settled')));
      const actions = element('td');
      const group = element('div', '', 'flex gap-8');
      group.append(button('Edit / restock', () => openProduct(product)), button('Archive', async event => {
        if (!confirm('Archive this product? Existing order records will remain available.')) return;
        event.currentTarget.disabled = true;
        try {
          await apiFetch('/api/inventory/products/' + product.id, { method: 'DELETE' });
          await loadInventory();
          showToast('Product archived.', 'success');
        } catch (error) {
          event.target.disabled = false;
          errorMessage(error);
        }
      }));
      actions.append(group);
      row.append(element('td', product.name, 'font-bold'), element('td', product.category),
        element('td', formatMoney(product.price), 'tabular-nums'), element('td', String(product.stock), 'tabular-nums'),
        element('td', product.expiresOn || '—'), statusCell, actions);
      return row;
    }));
  }

  function openProduct(product = null) {
    editingProduct = product;
    byId('product-form').reset();
    byId('product-error').textContent = '';
    byId('product-modal-title').textContent = product ? 'Edit inventory product' : 'Add inventory product';
    for (const [id, key] of [['prod-name', 'name'], ['prod-cat', 'category'], ['prod-price', 'price'], ['prod-stock', 'stock'], ['prod-min-stock', 'minStock'], ['prod-expiry', 'expiresOn']]) {
      byId(id).value = product?.[key] ?? (key === 'minStock' ? 5 : '');
    }
    byId('modal-product-backdrop').classList.add('modal-backdrop--open');
    byId('prod-name').focus();
  }

  async function inventoryPage() {
    byId('inv-search').addEventListener('input', renderInventory);
    byId('inv-cat-filter').addEventListener('change', renderInventory);
    byId('btn-open-add-product').addEventListener('click', () => openProduct());
    for (const id of ['btn-close-product-modal', 'btn-product-cancel']) {
      byId(id).addEventListener('click', () => byId('modal-product-backdrop').classList.remove('modal-backdrop--open'));
    }
    byId('product-form').addEventListener('submit', async event => {
      event.preventDefault();
      const save = byId('btn-product-save');
      const data = {
        name: byId('prod-name').value.trim().replace(/\s+/g, ' '),
        category: byId('prod-cat').value.trim().replace(/\s+/g, ' '),
        price: byId('prod-price').valueAsNumber, stock: byId('prod-stock').valueAsNumber,
        minStock: byId('prod-min-stock').valueAsNumber, expiresOn: byId('prod-expiry').value || null
      };
      if (/[<>]/.test(data.name + data.category)) {
        byId('product-error').textContent = 'Enter product details without angle brackets.';
        return;
      }
      if (editingProduct) data.version = editingProduct.version;
      save.disabled = true;
      try {
        await apiFetch('/api/inventory/products' + (editingProduct ? '/' + editingProduct.id : ''), {
          method: editingProduct ? 'PATCH' : 'POST', body: data
        });
        byId('modal-product-backdrop').classList.remove('modal-backdrop--open');
        await loadInventory();
        showToast('Inventory saved.', 'success');
      } catch (error) {
        byId('product-error').textContent = Object.values(error.fields || {})[0] || error.message;
        errorMessage(error);
      } finally {
        save.disabled = false;
      }
    });
    await loadInventory();
    if (new URLSearchParams(location.search).get('openModal') === 'true') openProduct();
  }

  async function loadOrders() {
    const orders = await apiFetch('/api/orders');
    const status = byId('order-status-filter').value;
    const filtered = orders.filter(order => !status || order.status === status);
    const grid = byId('orders-grid');
    if (!filtered.length) {
      grid.replaceChildren(element('p', 'No orders in this view.', 'text-muted'));
      return;
    }
    grid.replaceChildren(...filtered.map(order => {
      const card = element('article', '', 'card');
      const heading = element('div', '', 'flex justify-between items-center mb-12');
      heading.append(element('h3', 'Order #' + order.id, 'font-bold'), element('span', order.status, 'badge badge--role'));
      const items = element('ul', '', 'text-sm mb-16');
      for (const item of order.items) items.append(element('li', item.quantity + ' × ' + item.name + ' · ' + formatMoney(item.unitPrice)));
      const actions = element('div', '', 'flex gap-8 flex-wrap mt-16');
      for (const next of order.nextStatuses) actions.append(button(next === 'Cancelled' ? 'Cancel order' : 'Mark ' + next, async event => {
        if (!confirm('Change order #' + order.id + ' to ' + next + '?')) return;
        const control = event.currentTarget;
        control.disabled = true;
        try {
          await apiFetch('/api/orders/' + order.id + '/status', { method: 'PATCH', body: { status: next } });
          await loadOrders();
          showToast('Order status saved.', 'success');
        } catch (error) {
          control.disabled = false;
          errorMessage(error);
        }
      }));
      card.append(heading, element('p', order.customer + ' · ' + order.phone, 'font-semibold text-sm mb-8'),
        element('p', order.address, 'text-sm text-muted mb-8'), element('p', dateText(order.createdAt), 'text-xs text-muted mb-12'),
        items, element('p', formatMoney(order.total) + ' · Cash on Delivery', 'font-bold'), actions);
      return card;
    }));
  }

  async function reportsPage() {
    async function loadReport() {
      report = await apiFetch('/api/reports?days=' + byId('report-days').value);
      byId('kpi-collections').textContent = formatMoney(report.collections);
      byId('kpi-credits').textContent = formatMoney(report.credits);
      byId('kpi-debtors').textContent = String(report.debtors.length);
      byId('kpi-sales').textContent = formatMoney(report.deliveredSales);
      const body = byId('top-debtors-tbody');
      body.replaceChildren(...report.debtors.map(customer => {
        const row = element('tr');
        row.append(element('td', customer.name), element('td', customer.phone), element('td', formatMoney(customer.balance), 'tabular-nums'));
        return row;
      }));
      if (!report.debtors.length) tableEmpty(body, 'No outstanding balances.', 3);
      byId('full-audit-stream').replaceChildren(...report.audit.map(item => element('p',
        dateText(item.ts) + ' · ' + item.action + ' · ' + item.target, 'text-sm mb-8')));
      if (!report.audit.length) byId('full-audit-stream').textContent = 'No activity yet.';
    }
    byId('report-days').addEventListener('change', () => loadReport().catch(errorMessage));
    byId('btn-export-csv').addEventListener('click', () => {
      if (!report) return;
      const quote = value => '"' + DS_VALIDATORS.neutralizeCsvCell(value).replaceAll('"', '""') + '"';
      const rows = [['Customer', 'Masked phone', 'Balance PKR'], ...report.debtors.map(row => [row.name, row.phone, String(row.balance)])];
      const url = URL.createObjectURL(new Blob([rows.map(row => row.map(quote).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      const link = element('a');
      link.href = url;
      link.download = 'dukaan-debtors.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    await loadReport();
  }

  async function loadCatalog(shopId) {
    const result = await apiFetch('/api/shops/' + encodeURIComponent(shopId) + '/catalog');
    byId('storefront-title').textContent = result.shop.name;
    byId('storefront-description').textContent = result.shop.description;
    byId('storefront-address').textContent = result.shop.address + ', ' + result.shop.city;
    products = result.products;
    const grid = byId('catalog-grid');
    grid.replaceChildren(...products.map(product => {
      const card = element('article', '', 'card');
      card.append(element('h2', product.name, 'font-bold text-lg mb-8'), element('p', product.category, 'text-sm text-muted mb-8'),
        element('p', formatMoney(product.price), 'font-bold text-primary mb-8'), element('p', product.stock + ' available', 'text-xs text-muted mb-16'),
        button('Add to cart', () => {
          const quantity = (cart.get(product.id) || 0) + 1;
          if (quantity > Math.min(product.stock, 100)) return showToast('The requested quantity is unavailable.', 'danger');
          cart.set(product.id, quantity);
          renderCart();
        }, 'btn btn--primary'));
      return card;
    }));
    if (!products.length) grid.append(element('p', 'The shop has no available products yet.', 'text-muted'));
  }

  function renderCart() {
    const list = byId('cart-items');
    let total = 0;
    list.replaceChildren();
    for (const [id, quantity] of cart) {
      const product = products.find(item => item.id === id);
      if (!product) {
        cart.delete(id);
        continue;
      }
      total += product.price * quantity;
      const row = element('div', '', 'flex justify-between items-center gap-12 mb-8');
      row.append(element('span', quantity + ' × ' + product.name + ' · ' + formatMoney(product.price * quantity), 'text-sm'),
        button('Remove', () => {
          cart.delete(id);
          renderCart();
        }));
      list.append(row);
    }
    if (!cart.size) list.append(element('p', 'Your cart is empty.', 'text-muted'));
    byId('cart-total').textContent = formatMoney(total);
    byId('checkout-submit').disabled = cart.size === 0;
  }

  function showReceipt(result) {
    byId('order-receipt').textContent = result.receipt;
    byId('track-receipt').value = result.receipt;
    byId('checkout-result').classList.remove('hidden');
    byId('checkout-result').scrollIntoView({ block: 'nearest' });
  }

  async function storefrontPage() {
    const shopId = new URLSearchParams(location.search).get('shop');
    if (!/^[1-9]\d*$/.test(shopId || '')) throw new Error('Choose a shop from Browse Shops first.');
    await loadCatalog(shopId);
    renderCart();
    byId('checkout-form').addEventListener('submit', async event => {
      event.preventDefault();
      if (!cart.size) return;
      const data = {
        customerName: byId('checkout-name').value.trim().replace(/\s+/g, ' '), phone: byId('checkout-phone').value.trim(),
        address: byId('checkout-address').value.trim().replace(/\s+/g, ' '),
        items: [...cart].map(([productId, quantity]) => ({ productId, quantity }))
      };
      const fingerprint = JSON.stringify(data);
      if (checkoutFingerprint !== fingerprint) {
        checkoutFingerprint = fingerprint;
        checkoutId = crypto.randomUUID();
      }
      const submit = byId('checkout-submit');
      submit.disabled = true;
      byId('checkout-error').textContent = '';
      try {
        const result = await apiFetch('/api/shops/' + shopId + '/orders', { method: 'POST', body: { ...data, requestId: checkoutId } });
        showReceipt(result);
        byId('checkout-form').reset();
        cart.clear();
        checkoutFingerprint = '';
        await loadCatalog(shopId);
        renderCart();
        showToast('Order placed. Save your receipt reference to track it.', 'success');
      } catch (error) {
        byId('checkout-error').textContent = Object.values(error.fields || {})[0] || error.message;
        errorMessage(error);
        submit.disabled = false;
      }
    });
    byId('track-form').addEventListener('submit', async event => {
      event.preventDefault();
      try {
        const result = await apiFetch('/api/orders/track', { method: 'POST', body: { receipt: byId('track-receipt').value.trim() } });
        byId('tracking-result').textContent = 'Order #' + result.id + ' · ' + result.status + ' · ' + formatMoney(result.total) + ' · ' + dateText(result.createdAt);
      } catch (error) {
        byId('tracking-result').textContent = 'The order could not be found or verified.';
        errorMessage(error);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      if (page === 'storefront.html') return await storefrontPage();
      if (!await DS_AUTH.ready) return;
      await ownerHeader();
      if (page === 'app-inventory.html') await inventoryPage();
      if (page === 'app-orders.html') {
        byId('order-status-filter').addEventListener('change', () => loadOrders().catch(errorMessage));
        await loadOrders();
      }
      if (page === 'app-reports.html') await reportsPage();
    } catch (error) {
      errorMessage(error);
      const feedback = byId('commerce-load-error');
      if (feedback) feedback.textContent = error.message + ' Reload the page to try again.';
    }
  });
  window.addEventListener('pagehide', () => {
    cart.clear();
    products = [];
    report = null;
    document.querySelectorAll('form').forEach(form => form.reset());
  });
})();
