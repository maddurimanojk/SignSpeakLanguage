# Authorized Lab Tool Verification Templates (Module 2 & Module 3)

> **Note:** This file provides structured assessment checklists and report templates for the external Kali Linux / desktop security tools listed in the project presentation (**Nmap**, **OWASP ZAP**, **Burp Suite Community**, **SQLMap**, and **Postman**). These external tools are intended to be executed only against your isolated local/lab test instance (`http://localhost:3000`).

---

## 1. Nmap — Port & Service Verification Template

- **Target:** `127.0.0.1` (Authorized local test server)
- **Verification Goal:** Confirm only expected application (`3000`/`443`) and local database (`27017`, if MongoDB is enabled) ports are exposed.

| Port | Protocol | Expected Service | Observed State | Finding / Action |
|---|---|---|---|---|
| `3000` | TCP | Node.js / Express (`http`) | _Record after scan_ | Expected application port |
| `27017` | TCP | MongoDB (localhost-only, optional) | _Record after scan_ | Bind to `127.0.0.1` only |

---

## 2. OWASP ZAP — Automated Baseline Scan Checklist

- **Target:** `http://localhost:3000`
- **Verification Criteria:**
  - [ ] `Content-Security-Policy` header present (`default-src 'self'; script-src 'self'`)
  - [ ] `X-Content-Type-Options: nosniff` present
  - [ ] `X-Frame-Options` / `frame-ancestors 'none'` configured
  - [ ] `X-Powered-By` header removed
  - [ ] `session_token` cookie includes `HttpOnly` and `SameSite=Strict`
  - [ ] No stack traces or database errors exposed on 400/404 responses

---

## 3. Burp Suite (Community) — Manual Request & Access Control Checklist

- **Verification Criteria:**
  - [ ] Changing `totalAmount` in `POST /api/orders` does not alter server-calculated order total
  - [ ] Removing `X-CSRF-Token` on `POST`/`PUT`/`PATCH`/`DELETE` returns `403 Forbidden`
  - [ ] Requesting another user's order via `GET /api/orders/:id` returns `403 Forbidden`
  - [ ] Accessing `/api/admin/*` with a customer cookie returns `403 Forbidden`

---

## 4. SQLMap — Query & Error-Handling Verification Checklist

- **Verification Criteria:**
  - [ ] Parameterised/sanitized endpoints (`/api/products?q=...`, `/api/products/:id`) return clean JSON without database error leakage or stack traces.

---

## 5. Postman — API Functional & Negative Test Collection

- **Collection File:** [docs/postman_collection.json](../docs/postman_collection.json)
- **Endpoints Covered:**
  - `GET /api/health`
  - `POST /api/auth/register` & `POST /api/auth/login`
  - `GET /api/products?q=Key`
  - `POST /api/cart/items` & `GET /api/cart`
  - `POST /api/orders` & `GET /api/orders`
  - `GET /api/wishlist`
  - `GET /api/security/assessment`
  - `GET /api/admin/overview` & `GET /api/admin/security-logs`
