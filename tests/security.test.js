const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.DB_MODE = 'memory';
process.env.AUTH_RATE_LIMIT_MAX = '100';

const { initDatabase, resetDatabase, repository } = require('../src/db/repository');
const { createApp } = require('../src/app');

function extractCookies(setCookieHeaders) {
  const jar = {};
  for (const header of setCookieHeaders || []) {
    const [pair] = header.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx > 0) {
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      jar[name] = val;
    }
  }
  return jar;
}

function buildCookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function request(baseUrl, path, { method = 'GET', body, cookies, csrfToken } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookies && Object.keys(cookies).length > 0) headers['Cookie'] = buildCookieHeader(cookies);
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const setCookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, setCookies, data };
}

describe('Secure E-Commerce Application — Functional & Defensive Security Tests', () => {
  let server;
  let baseUrl;

  before(async () => {
    await initDatabase('memory');
    await resetDatabase();
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sets hardened security headers and omits X-Powered-By', async () => {
    const res = await request(baseUrl, '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('content-security-policy').includes("default-src 'self'"));
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });

  it('prevents privilege escalation during registration and sets HttpOnly SameSite cookies', async () => {
    const reg = await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Alice Buyer',
        email: 'alice@shop.test',
        password: 'AliceSecure@123',
        role: 'admin'
      }
    });

    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'customer');
    assert.ok(reg.data.csrfToken);

    const sessionCookieLine = reg.setCookies.find((c) => c.startsWith('session_token='));
    assert.ok(sessionCookieLine);
    assert.ok(sessionCookieLine.toLowerCase().includes('httponly'));
    assert.ok(sessionCookieLine.toLowerCase().includes('samesite=strict'));

    const storedUser = await repository.findUserByEmail('alice@shop.test');
    assert.notEqual(storedUser.passwordHash, 'AliceSecure@123');
    assert.ok(storedUser.passwordHash.startsWith('$2'));
  });

  it('enforces CSRF validation on authenticated state-changing requests', async () => {
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@shop.test', password: 'Customer@123' }
    });
    assert.equal(login.status, 200);
    const cookies = extractCookies(login.setCookies);

    const products = await request(baseUrl, '/api/products');
    const productId = products.data.products[0]._id;

    // Missing X-CSRF-Token must be blocked
    const noCsrf = await request(baseUrl, '/api/cart/items', {
      method: 'POST',
      cookies,
      body: { productId, quantity: 1 }
    });
    assert.equal(noCsrf.status, 403);
  });

  it('completes Module 1 cart & simulated checkout while computing prices server-side', async () => {
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@shop.test', password: 'Customer@123' }
    });
    const cookies = extractCookies(login.setCookies);
    const csrfToken = login.data.csrfToken;

    const searchRes = await request(baseUrl, '/api/products?q=Hardware');
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.data.products.length >= 1);
    const targetProduct = searchRes.data.products[0];

    const addRes = await request(baseUrl, '/api/cart/items', {
      method: 'POST',
      cookies,
      csrfToken,
      body: { productId: targetProduct._id, quantity: 2 }
    });
    assert.equal(addRes.status, 201);
    assert.equal(addRes.data.cart.subtotal, Math.round(targetProduct.price * 2 * 100) / 100);

    // Attempt to pass tampered totalAmount in checkout body; server must ignore it
    const orderRes = await request(baseUrl, '/api/orders', {
      method: 'POST',
      cookies,
      csrfToken,
      body: {
        totalAmount: 0.01,
        shippingAddress: {
          fullName: 'Demo Customer',
          street: '100 Secure Ave',
          city: 'Chennai',
          postalCode: '600001'
        },
        payment: {
          method: 'MOCK_CARD',
          testCardNumber: '4242424242424242'
        }
      }
    });

    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.order.totalAmount, Math.round(targetProduct.price * 2 * 100) / 100);
    assert.equal(orderRes.data.order.status, 'Paid (Simulated)');
    assert.equal(orderRes.data.order.payment.maskedCard, '****-****-****-4242');

    // Verify object-level access control (IDOR prevention): Alice cannot read Demo Customer's order
    const aliceLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@shop.test', password: 'AliceSecure@123' }
    });
    const aliceCookies = extractCookies(aliceLogin.setCookies);

    const idorAttempt = await request(baseUrl, `/api/orders/${orderRes.data.order._id}`, {
      cookies: aliceCookies
    });
    assert.equal(idorAttempt.status, 403);
  });

  it('enforces RBAC on admin endpoints and sanitizes operator-shaped input', async () => {
    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@shop.test', password: 'Customer@123' }
    });
    const custCookies = extractCookies(custLogin.setCookies);

    const custAdminCheck = await request(baseUrl, '/api/admin/orders', {
      cookies: custCookies
    });
    assert.equal(custAdminCheck.status, 403);

    // Operator-shaped login payload is stripped and rejected cleanly
    const malformedLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: { $ne: '' }, password: { $gt: '' } }
    });
    assert.equal(malformedLogin.status, 400);

    // Admin can access security logs and create products
    const adminLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@shop.test', password: 'AdminSecure@123' }
    });
    assert.equal(adminLogin.status, 200);
    const adminCookies = extractCookies(adminLogin.setCookies);

    const logsRes = await request(baseUrl, '/api/admin/security-logs', {
      cookies: adminCookies
    });
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.data.logs.some((l) => l.eventType === 'IDOR_ATTEMPT_BLOCKED'));
  });

  it('temporarily locks account after 5 consecutive failed logins', async () => {
    await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Lock Test',
        email: 'locktest@shop.test',
        password: 'LockUser@123'
      }
    });

    for (let i = 0; i < 5; i += 1) {
      const attempt = await request(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'locktest@shop.test', password: 'WrongPassword1!' }
      });
      assert.equal(attempt.status, 401);
    }

    const lockedAttempt = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'locktest@shop.test', password: 'LockUser@123' }
    });
    assert.equal(lockedAttempt.status, 423);
  });

  it('serves Security Dashboard assessment data, wishlist CRUD, sorting, and admin overview', async () => {
    const assessment = await request(baseUrl, '/api/security/assessment');
    assert.equal(assessment.status, 200);
    assert.equal(assessment.data.controlsSummary.verifiedControls, 7);
    assert.ok(Array.isArray(assessment.data.hardeningMatrix));
    assert.ok(Array.isArray(assessment.data.toolchainGuide));

    const sorted = await request(baseUrl, '/api/products?sort=price_asc');
    assert.equal(sorted.status, 200);
    assert.ok(sorted.data.products.length >= 2);
    assert.ok(sorted.data.products[0].price <= sorted.data.products[1].price);

    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@shop.test', password: 'Customer@123' }
    });
    const custCookies = extractCookies(custLogin.setCookies);
    const custCsrf = custLogin.data.csrfToken;

    const firstProdId = sorted.data.products[0]._id;
    const wishAdd = await request(baseUrl, `/api/wishlist/${firstProdId}`, {
      method: 'POST',
      cookies: custCookies,
      csrfToken: custCsrf
    });
    assert.equal(wishAdd.status, 201);
    assert.equal(wishAdd.data.items.length, 1);

    const wishDel = await request(baseUrl, `/api/wishlist/${firstProdId}`, {
      method: 'DELETE',
      cookies: custCookies,
      csrfToken: custCsrf
    });
    assert.equal(wishDel.status, 200);
    assert.equal(wishDel.data.items.length, 0);

    const adminLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@shop.test', password: 'AdminSecure@123' }
    });
    const adminCookies = extractCookies(adminLogin.setCookies);
    const overview = await request(baseUrl, '/api/admin/overview', { cookies: adminCookies });
    assert.equal(overview.status, 200);
    assert.ok(overview.data.overview.totalProducts >= 9);
  });

  it('validates current password before allowing password change', async () => {
    const reg = await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Pw Change User',
        email: 'pwchange@shop.test',
        password: 'OldPassword@123'
      }
    });
    assert.equal(reg.status, 201);
    const cookies = extractCookies(reg.setCookies);
    const csrfToken = reg.data.csrfToken;

    const badCur = await request(baseUrl, '/api/auth/change-password', {
      method: 'POST',
      cookies,
      csrfToken,
      body: { currentPassword: 'WrongPassword@1', newPassword: 'NewPassword@123' }
    });
    assert.equal(badCur.status, 401);

    const goodChange = await request(baseUrl, '/api/auth/change-password', {
      method: 'POST',
      cookies,
      csrfToken,
      body: { currentPassword: 'OldPassword@123', newPassword: 'NewPassword@123' }
    });
    assert.equal(goodChange.status, 200);

    const relogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'pwchange@shop.test', password: 'NewPassword@123' }
    });
    assert.equal(relogin.status, 200);
  });

  it('allows downloading generated Excel, CSV, and Markdown test reports safely', async () => {
    for (const fmt of ['excel', 'csv', 'markdown']) {
      const res = await fetch(`${baseUrl}/api/security/reports/${fmt}`);
      assert.equal(res.status, 200);
      assert.ok((res.headers.get('content-disposition') || '').includes('attachment'));
    }

    const unknown = await fetch(`${baseUrl}/api/security/reports/invalid-format`);
    assert.equal(unknown.status, 404);
  });
});
