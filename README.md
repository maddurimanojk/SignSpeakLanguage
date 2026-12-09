# Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment

An end-to-end implementation of a secure e-commerce web application (**ShieldShop**) built with **HTML, CSS, JavaScript, Node.js, Express.js, and MongoDB**, paired with OWASP Top 10 defensive hardening, automated security verification tests, a Postman collection, and a security assessment report.

## Project Modules

1. **Module 1: Product, Cart, Order & Payment Simulation**
   - User registration & login (`Customer` and `Administrator` roles)
   - Product catalogue browsing, keyword search, and category filtering
   - Shopping cart management (add, update quantity, remove items)
   - Order placement with server-side price/stock verification and simulated payment gateway (`MOCK_CARD`, `MOCK_UPI`, `MOCK_WALLET` — no real card processing)
   - Admin panel for product management, order status updates, and security audit logs

2. **Module 2 & 3: Security Hardening & Verification**
   - **Security Headers & CSP**: Configured via `helmet` (no inline scripts/styles, `frame-ancestors 'none'`, `X-Powered-By` disabled)
   - **Input Validation & Sanitization**: Strict validators and recursive stripping of `$` / `.` / prototype-pollution keys
   - **XSS Prevention**: Safe DOM construction (`textContent` / `createElement`) + strict CSP
   - **Authentication & Session Security**: `bcryptjs` password hashing, `HttpOnly` + `SameSite=Strict` JWT cookies, double-submit CSRF token (`X-CSRF-Token`), brute-force rate limiting & account lockout
   - **Access Control**: Role-based access control (`requireRole('admin')`) and object-level ownership checks (`order.userId === req.user.id`)
   - **Security Audit Logging**: Persistent security events (`LOGIN_FAILURE`, `IDOR_ATTEMPT_BLOCKED`, `ACCESS_DENIED`, `CSRF_VALIDATION_FAILED`)

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment (optional)
By default (`DB_MODE=local`), the server uses a persistent local JSON database stored in `data/store.json` so all registered users, products, carts, orders, and security audit logs persist across restarts without requiring a separate MongoDB installation.

To connect to **MongoDB**, copy `.env.example` to `.env` and set:
```env
DB_MODE=mongodb
MONGO_URI=mongodb://127.0.0.1:27017/secure_ecommerce
```

### 3. Run the application
Double-click `start-app.bat` (opens `http://localhost:3000` automatically), or run:
```bash
npm start
```
Open `http://localhost:3000` in your browser.

### Demo Accounts
- **Customer:** `customer@shop.test` / `Customer@123`
- **Admin:** `admin@shop.test` / `AdminSecure@123`

### 4. Run Automated Functional & Security Verification Tests
```bash
npm test
```

## Documentation, Test Reports & Assessment Artifacts
- **Automated Test Execution Report:** [reports/TEST_EXECUTION_REPORT.md](reports/TEST_EXECUTION_REPORT.md) (`npm run report` regenerates [reports/latest-test-run.txt](reports/latest-test-run.txt) and [reports/TEST_EXECUTION_REPORT.md](reports/TEST_EXECUTION_REPORT.md))
- **OWASP Hardening Verification Report:** [reports/OWASP_HARDENING_VERIFICATION_REPORT.md](reports/OWASP_HARDENING_VERIFICATION_REPORT.md)
- **Lab Tool Verification Templates:** [reports/LAB_TOOL_VERIFICATION_TEMPLATES.md](reports/LAB_TOOL_VERIFICATION_TEMPLATES.md)
- **Postman Collection:** [docs/postman_collection.json](docs/postman_collection.json)
- **Security Assessment & Hardening Report:** [docs/SECURITY_ASSESSMENT_REPORT.md](docs/SECURITY_ASSESSMENT_REPORT.md)
- **GitHub Actions CI Workflow:** [.github/workflows/ci.yml](.github/workflows/ci.yml)
