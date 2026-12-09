# Security Assessment & Hardening Report

**Project Title:** Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment  
**Scope:** Authorized local/isolated test environment (`http://localhost:3000` / optional HTTPS)

---

## 1. Executive Summary

This report documents the architecture, OWASP Top 10 (2021) defensive controls, verification methodology using the project toolchain, and before-and-after security hardening posture of the **ShieldShop** e-commerce application.

---

## 2. System Architecture Overview

| Layer | Technologies | Responsibilities |
|---|---|---|
| Presentation Layer (Frontend) | HTML5, CSS3, Vanilla JavaScript | Product catalog, search/filter, authentication forms, cart management, simulated checkout, admin panel. Uses safe DOM APIs (`textContent`, `createElement`) with zero inline scripts/styles. |
| Application Layer (Backend API) | Node.js, Express.js | REST APIs for `/api/auth`, `/api/products`, `/api/cart`, `/api/orders`, `/api/admin`. Enforces Helmet CSP, input sanitization, CSRF verification, JWT `HttpOnly` sessions, RBAC, and rate limiting. |
| Data Layer | MongoDB (Mongoose) / Built-in In-Memory Store | Stores `User`, `Product`, `Cart`, `Order`, and `SecurityLog` records with strict schema validation. |
| Assessment Toolchain | Kali Linux, Nmap, OWASP ZAP, Burp Suite (Community), SQLMap, Postman | Authorized environment reconnaissance, header/cookie inspection, OWASP Top 10 defensive verification, and API validation. |

---

## 3. Tool-by-Tool Authorized Assessment Methodology

> **Authorization Notice:** All security verification procedures are strictly scoped to the isolated local/lab instance of this application using dummy accounts and simulated payment tokens.

1. **Kali Linux (Isolated Test Environment)**
   - Hosts the assessment utilities on an isolated host-only/loopback test network targeting only the local test server.
2. **Nmap (Port & Service Verification)**
   - Verifies that only the intended application port (`3000` or `443`) and database port (`27017`, bound to localhost only) are exposed, confirming minimal attack surface.
   - Example defensive check: `nmap -sV -p 3000,27017 127.0.0.1`
3. **OWASP ZAP (Automated OWASP Top 10 Baseline Scan)**
   - Runs passive and baseline spider checks against `http://localhost:3000` to confirm presence of `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, absence of `X-Powered-By`, and secure cookie flags (`HttpOnly`, `SameSite=Strict`).
4. **Burp Suite Community (HTTP Request & Session Inspection)**
   - Intercepts application requests in the lab browser to verify:
     - Passwords are never echoed in API responses.
     - Order totals are recalculated server-side (modifying client payloads cannot alter price).
     - Accessing another user's order ID returns `403 Forbidden` and logs `IDOR_ATTEMPT_BLOCKED`.
     - State-changing requests without `X-CSRF-Token` are rejected with `403`.
5. **SQLMap (Query & Error-Handling Verification)**
   - Verifies that search (`/api/products?q=...`) and parameterised endpoints do not expose database errors, stack traces, or unexpected query behavior, returning sanitized empty or `400`/`404` responses.
6. **Postman (Functional & Negative API Testing)**
   - Uses `docs/postman_collection.json` to validate happy paths and negative security cases (invalid input, missing auth cookie, missing CSRF header, non-admin access to `/api/admin/*`).

---

## 4. Before-and-After Security Hardening Matrix (OWASP Top 10 Mapping)

| OWASP Category | Unhardened Risk (Before) | Hardened Implementation (After) | Verified Control Location |
|---|---|---|---|
| **A01: Broken Access Control** | Horizontal privilege escalation (IDOR) on order lookup; vertical privilege escalation via role mass-assignment or unprotected admin routes. | Object-level ownership verification (`order.userId === req.user.id`); strict `requireRole('admin')`; registration hardcodes `role: 'customer'`; CSRF double-submit token check (`verifyCsrf`). | `src/routes/orders.js`, `src/routes/auth.js`, `src/middleware/security.js` |
| **A02: Cryptographic Failures** | Plaintext passwords, weak JWT secrets, sensitive card details stored in DB, unencrypted transport. | `bcryptjs` (10 salt rounds) password hashing; strong ephemeral/env `JWT_SECRET`; only masked last-4 simulated card digits stored; optional HTTPS (`ENABLE_HTTPS=true`). | `src/routes/auth.js`, `src/utils/validators.js`, `src/server.js` |
| **A03: Injection (NoSQL / XSS)** | Unsanitized query objects (`$ne`/`$gt`), regex DoS, or `innerHTML` rendering leading to stored/reflected XSS. | Recursive `sanitizeRequestInputs` strips `$`/`.`/`__proto__` keys; regex escaping (`escapeRegex`); strict input validation; frontend uses `textContent` & strict CSP (`script-src 'self'`). | `src/middleware/security.js`, `src/utils/validators.js`, `public/js/app.js` |
| **A04: Insecure Design** | Client-controlled prices/totals during checkout; unbounded quantities. | Checkout strictly recalculates prices and stock from DB `Product` records; quantities capped `1..50`. | `src/routes/orders.js`, `src/routes/cart.js` |
| **A05: Security Misconfiguration** | Default Express `X-Powered-By` header, missing security headers, permissive CORS, verbose stack traces. | `app.disable('x-powered-by')`, `helmet` security headers & CSP, `cors({ origin: false })`, generic `errorHandler` without stack traces. | `src/app.js`, `src/middleware/security.js` |
| **A07: Identification & Authentication Failures** | Unlimited brute-force login attempts; tokens in `localStorage`; weak passwords. | `authLimiter` rate limiting + 5-failure temporary account lockout; JWT stored in `HttpOnly`, `SameSite=Strict` cookie; password complexity policy enforced. | `src/routes/auth.js`, `src/middleware/security.js` |
| **A09: Security Logging & Monitoring Failures** | No audit trail for failed logins, rate-limit hits, CSRF failures, or IDOR attempts. | Structured `SecurityLog` collection recording `LOGIN_FAILURE`, `RATE_LIMIT_EXCEEDED`, `CSRF_VALIDATION_FAILED`, `ACCESS_DENIED`, `IDOR_ATTEMPT_BLOCKED`, viewable in Admin Panel. | `src/db/repository.js`, `src/routes/admin.js` |

---

## 5. Automated Verification Summary

Run the built-in defensive verification suite via:

```bash
npm test
```

The automated suite in `tests/security.test.js` verifies Module 1 end-to-end e-commerce workflows as well as all defensive controls listed above.
