(() => {
  const state = {
    user: null,
    csrfToken: null,
    products: [],
    wishlist: [],
    cart: { items: [], subtotal: 0 },
    assessment: null,
    lastSelfChecks: []
  };

  function getCookie(name) {
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
    return null;
  }

  async function apiFetch(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrf = state.csrfToken || getCookie('csrf_token');
      if (csrf) {
        headers['X-CSRF-Token'] = csrf;
      }
    }
    const res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'same-origin'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function showAlert(message, type = 'success') {
    const banner = document.getElementById('alert-banner');
    banner.textContent = message;
    banner.className = `alert ${type}`;
    banner.classList.remove('hidden');
    setTimeout(() => {
      banner.classList.add('hidden');
    }, 4500);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function openModal(title, contentNode) {
    document.getElementById('modal-title').textContent = title;
    const body = document.getElementById('modal-body');
    body.replaceChildren(contentNode);
    document.getElementById('app-modal').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('app-modal').classList.add('hidden');
  }

  function switchView(viewId) {
    document.querySelectorAll('.view').forEach((node) => node.classList.add('hidden'));
    document.getElementById(viewId).classList.remove('hidden');
    document.querySelectorAll('.nav-btn').forEach((btn) => btn.classList.remove('active'));
    const map = {
      'view-catalog': 'nav-catalog',
      'view-wishlist': 'nav-wishlist',
      'view-cart': 'nav-cart',
      'view-orders': 'nav-orders',
      'view-security': 'nav-security',
      'view-account': 'nav-account',
      'view-admin': 'nav-admin',
      'view-auth': 'nav-auth'
    };
    const navBtn = document.getElementById(map[viewId]);
    if (navBtn) navBtn.classList.add('active');
  }

  function updateAuthUI() {
    const navOrders = document.getElementById('nav-orders');
    const navWishlist = document.getElementById('nav-wishlist');
    const navAccount = document.getElementById('nav-account');
    const navAdmin = document.getElementById('nav-admin');
    const navAuth = document.getElementById('nav-auth');
    const userPill = document.getElementById('user-pill');
    const userDisplay = document.getElementById('user-display');

    if (state.user) {
      navAuth.classList.add('hidden');
      userPill.classList.remove('hidden');
      navOrders.classList.remove('hidden');
      navWishlist.classList.remove('hidden');
      navAccount.classList.remove('hidden');
      userDisplay.textContent = `${state.user.name} (${state.user.role})`;
      if (state.user.role === 'admin') {
        navAdmin.classList.remove('hidden');
      } else {
        navAdmin.classList.add('hidden');
      }
      renderAccountDetails();
    } else {
      navAuth.classList.remove('hidden');
      userPill.classList.add('hidden');
      navOrders.classList.add('hidden');
      navWishlist.classList.add('hidden');
      navAccount.classList.add('hidden');
      navAdmin.classList.add('hidden');
    }
  }

  function openProductDetail(product) {
    const wrap = el('div', 'form-stack');
    const img = document.createElement('img');
    img.className = 'product-thumb';
    img.src = product.imageUrl || '/assets/placeholder.svg';
    img.alt = product.name;

    wrap.appendChild(img);
    wrap.appendChild(el('span', 'category-tag', product.category));
    wrap.appendChild(el('p', '', product.description));
    wrap.appendChild(el('p', 'price-row', `$${Number(product.price).toFixed(2)} · Available Stock: ${product.stock}`));

    const controls = el('div', 'cart-controls');
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.min = '1';
    qtyInput.max = String(Math.max(1, Math.min(50, product.stock)));
    qtyInput.value = '1';

    const addBtn = el('button', 'btn primary', product.stock > 0 ? 'Add Quantity to Cart' : 'Out of Stock');
    addBtn.type = 'button';
    addBtn.disabled = product.stock <= 0;
    addBtn.addEventListener('click', async () => {
      await addToCart(product._id, Number(qtyInput.value));
      closeModal();
    });

    controls.append(qtyInput, addBtn);
    wrap.appendChild(controls);
    openModal(product.name, wrap);
  }

  function renderProducts() {
    const grid = document.getElementById('product-grid');
    grid.replaceChildren();

    if (state.products.length === 0) {
      grid.appendChild(el('p', 'muted', 'No matching products found.'));
      return;
    }

    const wishlistIds = new Set(state.wishlist.map((w) => String(w._id)));

    for (const p of state.products) {
      const card = el('article', 'card product-card');

      const img = document.createElement('img');
      img.className = 'product-thumb';
      img.src = p.imageUrl || '/assets/placeholder.svg';
      img.alt = p.name;
      card.appendChild(img);

      const cat = el('span', 'category-tag', p.category);
      const title = el('h3', '', p.name);
      const desc = el('p', 'muted', p.description);

      const priceRow = el('div', 'price-row');
      priceRow.appendChild(el('span', '', `$${Number(p.price).toFixed(2)}`));
      priceRow.appendChild(el('span', 'muted', p.stock <= 5 ? `Low Stock: ${p.stock}` : `Stock: ${p.stock}`));

      const actions = el('div', 'card-actions');
      const addBtn = el('button', 'btn primary', p.stock > 0 ? 'Add to Cart' : 'Out of Stock');
      addBtn.type = 'button';
      addBtn.disabled = p.stock <= 0;
      addBtn.addEventListener('click', () => addToCart(p._id, 1));

      const detailBtn = el('button', 'btn-small', 'Details');
      detailBtn.type = 'button';
      detailBtn.addEventListener('click', () => openProductDetail(p));

      const saved = wishlistIds.has(String(p._id));
      const wishBtn = el('button', 'btn-small', saved ? 'Saved' : 'Save');
      wishBtn.type = 'button';
      wishBtn.addEventListener('click', () => toggleWishlist(p._id, saved));

      actions.append(addBtn, detailBtn, wishBtn);
      card.append(cat, title, desc, priceRow, actions);
      grid.appendChild(card);
    }
  }

  function renderWishlist() {
    document.getElementById('wishlist-count').textContent = String(state.wishlist.length);
    const grid = document.getElementById('wishlist-grid');
    grid.replaceChildren();

    if (state.wishlist.length === 0) {
      grid.appendChild(el('p', 'muted', 'No saved items in your wishlist yet.'));
      return;
    }

    for (const p of state.wishlist) {
      const card = el('article', 'card product-card');
      card.appendChild(el('span', 'category-tag', p.category));
      card.appendChild(el('h3', '', p.name));
      card.appendChild(el('p', 'muted', p.description));
      card.appendChild(el('div', 'price-row', `$${Number(p.price).toFixed(2)}`));

      const row = el('div', 'cart-controls');
      const moveBtn = el('button', 'btn primary', 'Move to Cart');
      moveBtn.type = 'button';
      moveBtn.disabled = p.stock <= 0;
      moveBtn.addEventListener('click', async () => {
        await addToCart(p._id, 1);
        await toggleWishlist(p._id, true);
      });

      const removeBtn = el('button', 'btn-small btn-danger', 'Remove');
      removeBtn.type = 'button';
      removeBtn.addEventListener('click', () => toggleWishlist(p._id, true));

      row.append(moveBtn, removeBtn);
      card.appendChild(row);
      grid.appendChild(card);
    }
  }

  function renderCart() {
    const container = document.getElementById('cart-items');
    const summary = document.getElementById('cart-summary');
    const countBadge = document.getElementById('cart-count');

    const totalItems = state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
    countBadge.textContent = String(totalItems);
    container.replaceChildren();

    if (!state.user) {
      container.appendChild(el('p', 'muted', 'Please sign in to manage your shopping cart.'));
      summary.textContent = '';
      return;
    }

    if (state.cart.items.length === 0) {
      container.appendChild(el('p', 'muted', 'Your shopping cart is empty.'));
      summary.textContent = 'Subtotal: $0.00';
      return;
    }

    for (const item of state.cart.items) {
      const row = el('div', 'cart-item');
      const info = el('div');
      info.appendChild(el('strong', '', item.name));
      info.appendChild(el('div', 'muted', `$${item.unitPrice.toFixed(2)} each · Line total: $${item.lineTotal.toFixed(2)}`));

      const controls = el('div', 'cart-controls');
      const qtyInput = document.createElement('input');
      qtyInput.type = 'number';
      qtyInput.min = '1';
      qtyInput.max = String(Math.min(50, item.stock || 50));
      qtyInput.value = String(item.quantity);
      qtyInput.setAttribute('aria-label', `Quantity for ${item.name}`);

      const updateBtn = el('button', 'btn-small', 'Update');
      updateBtn.type = 'button';
      updateBtn.addEventListener('click', () => updateCartItem(item.productId, Number(qtyInput.value)));

      const removeBtn = el('button', 'btn-small btn-danger', 'Remove');
      removeBtn.type = 'button';
      removeBtn.addEventListener('click', () => removeCartItem(item.productId));

      controls.append(qtyInput, updateBtn, removeBtn);
      row.append(info, controls);
      container.appendChild(row);
    }

    summary.textContent = `Subtotal: $${Number(state.cart.subtotal).toFixed(2)}`;
  }

  function openInvoiceModal(ord) {
    const wrap = el('div', 'form-stack');
    wrap.appendChild(el('p', '', `Order Number: ${ord.orderNumber}`));
    wrap.appendChild(el('p', 'muted', `Placed: ${new Date(ord.createdAt).toLocaleString()}`));
    wrap.appendChild(el('p', '', `Status: ${ord.status}`));
    wrap.appendChild(el('p', '', `Payment: ${ord.payment.method} (${ord.payment.maskedCard}) · Ref: ${ord.payment.transactionRef}`));
    wrap.appendChild(el('p', 'muted', `Ship To: ${ord.shippingAddress.fullName}, ${ord.shippingAddress.street}, ${ord.shippingAddress.city} ${ord.shippingAddress.postalCode}`));

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const hRow = document.createElement('tr');
    ['Item', 'Unit Price', 'Qty', 'Total'].forEach((h) => hRow.appendChild(el('th', '', h)));
    thead.appendChild(hRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const i of ord.items) {
      const tr = document.createElement('tr');
      tr.appendChild(el('td', '', i.name));
      tr.appendChild(el('td', '', `$${Number(i.unitPrice).toFixed(2)}`));
      tr.appendChild(el('td', '', String(i.quantity)));
      tr.appendChild(el('td', '', `$${(i.unitPrice * i.quantity).toFixed(2)}`));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    wrap.appendChild(el('p', 'cart-summary', `Grand Total: $${Number(ord.totalAmount).toFixed(2)}`));
    openModal(`Order Receipt — ${ord.orderNumber}`, wrap);
  }

  function buildOrderTracker(status) {
    const stages = ['Paid (Simulated)', 'Processing', 'Shipped', 'Delivered'];
    const tracker = el('div', 'tracker');
    if (status === 'Cancelled') {
      tracker.appendChild(el('span', 'badge-high', 'Cancelled'));
      return tracker;
    }
    const currentIdx = stages.indexOf(status);
    stages.forEach((stage, idx) => {
      const step = el('span', idx <= currentIdx ? 'tracker-step done' : 'tracker-step', stage);
      tracker.appendChild(step);
    });
    return tracker;
  }

  function renderOrders(orders, targetId, isAdmin = false) {
    const container = document.getElementById(targetId);
    container.replaceChildren();

    if (!orders || orders.length === 0) {
      container.appendChild(el('p', 'muted', 'No orders found.'));
      return;
    }

    for (const ord of orders) {
      const card = el('div', 'order-card');
      const header = el('div', 'row-between');
      header.appendChild(el('strong', '', `${ord.orderNumber} — $${Number(ord.totalAmount).toFixed(2)}`));
      header.appendChild(el('span', 'category-tag', ord.status));

      const meta = el(
        'div',
        'muted',
        `Payment: ${ord.payment.method} (${ord.payment.maskedCard}) · Ref: ${ord.payment.transactionRef}`
      );
      const itemsList = el(
        'div',
        'muted',
        ord.items.map((i) => `${i.name} x${i.quantity} ($${Number(i.unitPrice).toFixed(2)})`).join(', ')
      );

      card.append(header, buildOrderTracker(ord.status), meta, itemsList);

      const actionRow = el('div', 'cart-controls mt-16');
      const receiptBtn = el('button', 'btn-small', 'View Receipt');
      receiptBtn.type = 'button';
      receiptBtn.addEventListener('click', () => openInvoiceModal(ord));
      actionRow.appendChild(receiptBtn);

      if (isAdmin) {
        const select = document.createElement('select');
        select.className = 'compact-select';
        ['Pending', 'Paid (Simulated)', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].forEach((s) => {
          const opt = document.createElement('option');
          opt.value = s;
          opt.textContent = s;
          if (s === ord.status) opt.selected = true;
          select.appendChild(opt);
        });
        const saveBtn = el('button', 'btn-small primary', 'Update Status');
        saveBtn.type = 'button';
        saveBtn.addEventListener('click', () => updateOrderStatus(ord._id, select.value));
        actionRow.append(select, saveBtn);
      }

      card.appendChild(actionRow);
      container.appendChild(card);
    }
  }

  function renderAccountDetails() {
    const wrap = document.getElementById('account-details');
    wrap.replaceChildren();
    if (!state.user) return;
    wrap.appendChild(el('div', '', `Name: ${state.user.name}`));
    wrap.appendChild(el('div', '', `Email: ${state.user.email}`));
    wrap.appendChild(el('div', '', `Role: ${state.user.role}`));
    wrap.appendChild(el('div', 'badge-pass', 'Session Cookie: HttpOnly + SameSite=Strict'));
    wrap.appendChild(el('div', 'badge-pass', `CSRF Double-Submit Token: ${getCookie('csrf_token') ? 'Active' : 'Pending'}`));
  }

  function renderSecurityDashboard() {
    if (!state.assessment) return;
    const data = state.assessment;

    const kpiGrid = document.getElementById('sec-kpi-grid');
    kpiGrid.replaceChildren();
    const kpis = [
      { label: 'Verified OWASP Controls', val: `${data.controlsSummary.verifiedControls} / ${data.controlsSummary.totalControls}`, sub: 'Active Hardening Matrix' },
      { label: 'Database Layer', val: data.environment.dbMode.toUpperCase(), sub: 'Strict Schema & Sanitization' },
      { label: 'Auth & Session', val: `bcrypt (${data.controlsSummary.bcryptSaltRounds}x)`, sub: `Lockout after ${data.controlsSummary.accountLockoutThreshold} fails` },
      { label: 'Security Audit Events', val: String(data.metrics.totalSecurityEvents), sub: `HIGH: ${data.metrics.severityCounts.HIGH} · WARN: ${data.metrics.severityCounts.WARN}` }
    ];
    for (const k of kpis) {
      const card = el('div', 'kpi-card');
      card.appendChild(el('div', 'muted', k.label));
      card.appendChild(el('div', 'kpi-value', k.val));
      card.appendChild(el('div', 'muted', k.sub));
      kpiGrid.appendChild(card);
    }

    renderHardeningMatrix();

    const toolGrid = document.getElementById('toolchain-grid');
    toolGrid.replaceChildren();
    for (const t of data.toolchainGuide) {
      const card = el('div', 'tool-card');
      card.appendChild(el('span', 'category-tag', t.phase));
      card.appendChild(el('h4', '', t.tool));
      card.appendChild(el('p', 'muted', t.purpose));
      toolGrid.appendChild(card);
    }
  }

  function renderHardeningMatrix() {
    if (!state.assessment) return;
    const filter = document.getElementById('owasp-filter').value;
    const wrap = document.getElementById('hardening-matrix-wrap');
    wrap.replaceChildren();

    const rows = filter === 'ALL'
      ? state.assessment.hardeningMatrix
      : state.assessment.hardeningMatrix.filter((r) => r.id === filter);

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['OWASP Category', 'Before (Risk)', 'After (Hardening Applied)', 'Code Location', 'Status'].forEach((h) => {
      hr.appendChild(el('th', '', h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.appendChild(el('td', '', r.category));
      tr.appendChild(el('td', '', r.beforeRisk));
      tr.appendChild(el('td', '', r.afterDefense));
      tr.appendChild(el('td', 'muted', r.location));
      const statusCell = document.createElement('td');
      statusCell.appendChild(el('span', 'badge-pass', r.status));
      tr.appendChild(statusCell);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
  }

  async function runLiveSelfChecks() {
    const container = document.getElementById('selfcheck-results');
    container.replaceChildren(el('p', 'muted', 'Running live defensive checks...'));

    const checks = [];

    // 1. Security Headers Check
    const healthRes = await fetch('/api/health');
    const csp = healthRes.headers.get('content-security-policy');
    const xcto = healthRes.headers.get('x-content-type-options');
    const xpb = healthRes.headers.get('x-powered-by');
    checks.push({
      name: 'Helmet Security Headers & CSP',
      passed: Boolean(csp && xcto === 'nosniff' && !xpb),
      detail: `CSP active (${Boolean(csp)}), X-Content-Type-Options=${xcto}, X-Powered-By=${xpb || 'hidden'}`
    });

    // 2. Unauthenticated Admin Access Gate
    const adminProbe = await fetch('/api/admin/orders');
    const adminBlocked = adminProbe.status === 401 || adminProbe.status === 403;
    checks.push({
      name: 'Admin Endpoint Access Control Gate',
      passed: adminBlocked,
      detail: `GET /api/admin/orders returned HTTP ${adminProbe.status}`
    });

    // 3. CSRF Validation Gate (POST without X-CSRF-Token)
    const csrfProbe = await fetch('/api/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'probe', quantity: 1 })
    });
    const csrfBlocked = csrfProbe.status === 401 || csrfProbe.status === 403;
    checks.push({
      name: 'CSRF & Auth State-Change Guard',
      passed: csrfBlocked,
      detail: `POST /api/cart/items without X-CSRF-Token returned HTTP ${csrfProbe.status}`
    });

    // 4. Operator-Object Input Sanitization Check
    const sanitizeProbe = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: { $ne: '' }, password: { $gt: '' } })
    });
    checks.push({
      name: 'Input Sanitization & Type Validation',
      passed: sanitizeProbe.status === 400,
      detail: `Operator-object input rejected cleanly with HTTP ${sanitizeProbe.status}`
    });

    // 5. Generic Error Handling (No Stack Trace Leakage)
    const notFoundProbe = await fetch('/api/products/invalid-product-id-check');
    const errBody = await notFoundProbe.json().catch(() => ({}));
    checks.push({
      name: 'Safe Error Handling (No Stack Traces)',
      passed: notFoundProbe.status === 404 && !errBody.stack,
      detail: `HTTP ${notFoundProbe.status} returned clean JSON message without stack trace`
    });

    state.lastSelfChecks = checks;
    container.replaceChildren();

    for (const c of checks) {
      const row = el('div', 'selfcheck-item');
      const left = el('div');
      left.appendChild(el('strong', '', c.name));
      left.appendChild(el('div', 'muted', c.detail));
      const badge = el('span', c.passed ? 'badge-pass' : 'badge-high', c.passed ? 'PASS' : 'FAIL');
      row.append(left, badge);
      container.appendChild(row);
    }

    await loadSecurityDashboard();
  }

  function exportAssessmentReport() {
    const payload = {
      generatedAt: new Date().toISOString(),
      assessment: state.assessment,
      liveSelfChecks: state.lastSelfChecks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'security-assessment-report.json';
    a.click();
    URL.revokeObjectURL(url);
    showAlert('Security assessment report downloaded.');
  }

  function renderAdminDashboard(overview, orders, logs) {
    const kpiGrid = document.getElementById('admin-kpi-grid');
    kpiGrid.replaceChildren();
    const cards = [
      { label: 'Total Products', val: String(overview.totalProducts), sub: `Low stock alerts: ${overview.lowStockProducts}` },
      { label: 'Total Orders', val: String(overview.totalOrders), sub: 'Simulated & fulfilled' },
      { label: 'Simulated Revenue', val: `$${Number(overview.totalRevenue).toFixed(2)}`, sub: 'Excludes cancelled orders' },
      { label: 'Security Audit Events', val: String(overview.totalSecurityEvents), sub: `HIGH: ${overview.severityCounts.HIGH} · WARN: ${overview.severityCounts.WARN}` }
    ];
    for (const c of cards) {
      const card = el('div', 'kpi-card');
      card.appendChild(el('div', 'muted', c.label));
      card.appendChild(el('div', 'kpi-value', c.val));
      card.appendChild(el('div', 'muted', c.sub));
      kpiGrid.appendChild(card);
    }

    renderOrders(orders, 'admin-orders-list', true);
    renderAdminProducts();
    renderSecurityLogs(logs);
  }

  function renderAdminProducts() {
    const wrap = document.getElementById('admin-products-list');
    wrap.replaceChildren();
    if (state.products.length === 0) {
      wrap.appendChild(el('p', 'muted', 'No products in inventory.'));
      return;
    }

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['Name', 'Category', 'Price', 'Stock', 'Actions'].forEach((h) => hr.appendChild(el('th', '', h)));
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const p of state.products) {
      const tr = document.createElement('tr');
      tr.appendChild(el('td', '', p.name));
      tr.appendChild(el('td', '', p.category));
      tr.appendChild(el('td', '', `$${Number(p.price).toFixed(2)}`));
      tr.appendChild(el('td', '', String(p.stock)));

      const actTd = document.createElement('td');
      const controls = el('div', 'cart-controls');

      const editBtn = el('button', 'btn-small', 'Edit Stock/Price');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openEditProductModal(p));

      const delBtn = el('button', 'btn-small btn-danger', 'Delete');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => deleteProduct(p._id));

      controls.append(editBtn, delBtn);
      actTd.appendChild(controls);
      tr.appendChild(actTd);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
  }

  function openEditProductModal(product) {
    const form = el('form', 'form-stack');
    const priceInput = document.createElement('input');
    priceInput.type = 'number';
    priceInput.step = '0.01';
    priceInput.min = '0.01';
    priceInput.value = String(product.price);

    const stockInput = document.createElement('input');
    stockInput.type = 'number';
    stockInput.min = '0';
    stockInput.max = '10000';
    stockInput.value = String(product.stock);

    const l1 = el('label', '', 'Price ($)');
    l1.appendChild(priceInput);
    const l2 = el('label', '', 'Stock');
    l2.appendChild(stockInput);

    const saveBtn = el('button', 'btn primary', 'Save Changes');
    saveBtn.type = 'submit';

    form.append(l1, l2, saveBtn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiFetch(`/api/products/${encodeURIComponent(product._id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            price: Number(priceInput.value),
            stock: Number(stockInput.value)
          })
        });
        closeModal();
        await Promise.all([loadProducts(), loadAdminData()]);
        showAlert('Product updated.');
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });

    openModal(`Edit ${product.name}`, form);
  }

  async function deleteProduct(productId) {
    try {
      await apiFetch(`/api/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
      await Promise.all([loadProducts(), loadAdminData()]);
      showAlert('Product deleted.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  }

  function renderSecurityLogs(logs) {
    const wrap = document.getElementById('admin-logs-list');
    wrap.replaceChildren();

    if (!logs || logs.length === 0) {
      wrap.appendChild(el('p', 'muted', 'No audit logs recorded yet.'));
      return;
    }

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['Time', 'Severity', 'Event', 'Method/Path', 'Details'].forEach((h) => {
      headRow.appendChild(el('th', '', h));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const log of logs) {
      const tr = document.createElement('tr');
      tr.appendChild(el('td', '', new Date(log.createdAt).toLocaleString()));
      const sevTd = document.createElement('td');
      const sevClass = log.severity === 'HIGH' ? 'badge-high' : log.severity === 'WARN' ? 'badge-warn' : 'badge-pass';
      sevTd.appendChild(el('span', sevClass, log.severity));
      tr.appendChild(sevTd);
      tr.appendChild(el('td', '', log.eventType));
      tr.appendChild(el('td', '', `${log.method} ${log.path}`));
      tr.appendChild(el('td', '', log.details));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
  }

  async function loadProducts() {
    const q = document.getElementById('search-input').value;
    const category = document.getElementById('category-select').value;
    const sort = document.getElementById('sort-select').value;
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'All') params.set('category', category);
    if (sort) params.set('sort', sort);
    const data = await apiFetch(`/api/products?${params.toString()}`);
    state.products = data.products;
    renderProducts();
  }

  async function loadWishlist() {
    if (!state.user) {
      state.wishlist = [];
      renderWishlist();
      return;
    }
    const data = await apiFetch('/api/wishlist');
    state.wishlist = data.items;
    renderWishlist();
    renderProducts();
  }

  async function toggleWishlist(productId, currentlySaved) {
    if (!state.user) {
      showAlert('Please sign in to save items to your wishlist.', 'error');
      switchView('view-auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/wishlist/${encodeURIComponent(productId)}`, {
        method: currentlySaved ? 'DELETE' : 'POST'
      });
      state.wishlist = data.items;
      renderWishlist();
      renderProducts();
      showAlert(currentlySaved ? 'Removed from wishlist.' : 'Saved to wishlist.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  }

  async function loadCart() {
    if (!state.user) {
      state.cart = { items: [], subtotal: 0 };
      renderCart();
      return;
    }
    const data = await apiFetch('/api/cart');
    state.cart = data.cart;
    renderCart();
  }

  async function addToCart(productId, quantity = 1) {
    if (!state.user) {
      showAlert('Please sign in first to add items to your cart.', 'error');
      switchView('view-auth');
      return;
    }
    try {
      const data = await apiFetch('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity })
      });
      state.cart = data.cart;
      renderCart();
      showAlert('Item added to cart.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  }

  async function updateCartItem(productId, quantity) {
    try {
      const data = await apiFetch(`/api/cart/items/${encodeURIComponent(productId)}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity })
      });
      state.cart = data.cart;
      renderCart();
      showAlert('Cart updated.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  }

  async function removeCartItem(productId) {
    try {
      const data = await apiFetch(`/api/cart/items/${encodeURIComponent(productId)}`, {
        method: 'DELETE'
      });
      state.cart = data.cart;
      renderCart();
      showAlert('Item removed from cart.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  }

  async function loadMyOrders() {
    const data = await apiFetch('/api/orders');
    renderOrders(data.orders, 'orders-list', false);
  }

  async function loadSecurityDashboard() {
    const data = await apiFetch('/api/security/assessment');
    state.assessment = data;
    renderSecurityDashboard();
  }

  async function loadAdminData() {
    const severity = document.getElementById('log-severity-filter').value;
    const logUrl = severity ? `/api/admin/security-logs?severity=${encodeURIComponent(severity)}` : '/api/admin/security-logs';
    const [overviewData, ordersData, logsData] = await Promise.all([
      apiFetch('/api/admin/overview'),
      apiFetch('/api/admin/orders'),
      apiFetch(logUrl)
    ]);
    renderAdminDashboard(overviewData.overview, ordersData.orders, logsData.logs);
  }

  async function updateOrderStatus(orderId, status) {
    try {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      showAlert('Order status updated.');
      await loadAdminData();
    } catch (err) {
      showAlert(err.message, 'error');
    }
  }

  async function restoreSession() {
    try {
      const data = await apiFetch('/api/auth/me');
      state.user = data.user;
      state.csrfToken = data.csrfToken || getCookie('csrf_token');
    } catch {
      state.user = null;
      state.csrfToken = null;
    }
    updateAuthUI();
    await Promise.all([loadCart(), loadWishlist()]);
  }

  document.getElementById('nav-catalog').addEventListener('click', () => {
    switchView('view-catalog');
    loadProducts().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('nav-wishlist').addEventListener('click', () => {
    switchView('view-wishlist');
    loadWishlist().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('nav-cart').addEventListener('click', () => {
    switchView('view-cart');
    loadCart().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('nav-orders').addEventListener('click', () => {
    switchView('view-orders');
    loadMyOrders().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('nav-security').addEventListener('click', () => {
    switchView('view-security');
    loadSecurityDashboard().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('nav-account').addEventListener('click', () => {
    switchView('view-account');
    renderAccountDetails();
  });

  document.getElementById('nav-admin').addEventListener('click', () => {
    switchView('view-admin');
    Promise.all([loadProducts(), loadAdminData()]).catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('nav-auth').addEventListener('click', () => {
    switchView('view-auth');
  });

  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('app-modal').addEventListener('click', (e) => {
    if (e.target.id === 'app-modal') closeModal();
  });

  document.getElementById('btn-search').addEventListener('click', () => {
    loadProducts().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('category-select').addEventListener('change', () => {
    loadProducts().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('sort-select').addEventListener('change', () => {
    loadProducts().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('owasp-filter').addEventListener('change', renderHardeningMatrix);
  document.getElementById('btn-run-selfcheck').addEventListener('click', () => {
    runLiveSelfChecks().catch((e) => showAlert(e.message, 'error'));
  });
  document.getElementById('btn-export-report').addEventListener('click', exportAssessmentReport);

  document.getElementById('log-severity-filter').addEventListener('change', () => {
    loadAdminData().catch((e) => showAlert(e.message, 'error'));
  });

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value,
          password: document.getElementById('login-password').value
        })
      });
      state.user = data.user;
      state.csrfToken = data.csrfToken;
      updateAuthUI();
      await Promise.all([loadCart(), loadWishlist()]);
      switchView('view-catalog');
      showAlert(`Welcome back, ${data.user.name}!`);
    } catch (err) {
      showAlert(err.message, 'error');
    }
  });

  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('reg-name').value,
          email: document.getElementById('reg-email').value,
          password: document.getElementById('reg-password').value
        })
      });
      state.user = data.user;
      state.csrfToken = data.csrfToken;
      updateAuthUI();
      await Promise.all([loadCart(), loadWishlist()]);
      switchView('view-catalog');
      showAlert('Account registered and signed in!');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  });

  document.getElementById('change-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: document.getElementById('cur-password').value,
          newPassword: document.getElementById('new-password').value
        })
      });
      e.target.reset();
      showAlert('Password updated securely.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  });

  document.getElementById('btn-logout').addEventListener('click', async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore if session already expired
    }
    state.user = null;
    state.csrfToken = null;
    state.cart = { items: [], subtotal: 0 };
    state.wishlist = [];
    updateAuthUI();
    renderCart();
    renderWishlist();
    renderProducts();
    switchView('view-catalog');
    showAlert('Signed out.');
  });

  document.getElementById('pay-method').addEventListener('change', (e) => {
    const group = document.getElementById('mock-card-group');
    if (e.target.value === 'MOCK_CARD') {
      group.classList.remove('hidden');
    } else {
      group.classList.add('hidden');
    }
  });

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.user) {
      showAlert('Please sign in to place an order.', 'error');
      return;
    }
    try {
      const data = await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress: {
            fullName: document.getElementById('ship-name').value,
            street: document.getElementById('ship-street').value,
            city: document.getElementById('ship-city').value,
            postalCode: document.getElementById('ship-postal').value
          },
          payment: {
            method: document.getElementById('pay-method').value,
            testCardNumber: document.getElementById('pay-card').value
          }
        })
      });
      await Promise.all([loadCart(), loadProducts()]);
      switchView('view-orders');
      await loadMyOrders();
      showAlert(`Order ${data.order.orderNumber} placed with simulated payment!`);
    } catch (err) {
      showAlert(err.message, 'error');
    }
  });

  document.getElementById('admin-product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('prod-name').value,
          category: document.getElementById('prod-category').value,
          price: Number(document.getElementById('prod-price').value),
          stock: Number(document.getElementById('prod-stock').value),
          description: document.getElementById('prod-desc').value
        })
      });
      e.target.reset();
      await Promise.all([loadProducts(), loadAdminData()]);
      showAlert('Product created.');
    } catch (err) {
      showAlert(err.message, 'error');
    }
  });

  document.getElementById('btn-refresh-logs').addEventListener('click', () => {
    loadAdminData().catch((e) => showAlert(e.message, 'error'));
  });

  Promise.all([loadProducts(), restoreSession()]).catch((err) => {
    showAlert(err.message, 'error');
  });
})();
