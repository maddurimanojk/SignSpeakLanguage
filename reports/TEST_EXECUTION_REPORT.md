# Automated Test Execution Report

- **Project:** Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment
- **Run Timestamp (UTC):** 2026-12-09T18:12:13.897Z
- **Exit Code:** 0
- **Test Suite:** `tests/security.test.js`
- **Excel Workbook:** [test_execution_report.xlsx](./test_execution_report.xlsx)
- **CSV Table:** [test_execution_results.csv](./test_execution_results.csv)

## Execution Output

```text
▶ Secure E-Commerce Application — Functional & Defensive Security Tests
  ✔ sets hardened security headers and omits X-Powered-By (94.1724ms)
  ✔ prevents privilege escalation during registration and sets HttpOnly SameSite cookies (229.2586ms)
  ✔ enforces CSRF validation on authenticated state-changing requests (123.165ms)
  ✔ completes Module 1 cart & simulated checkout while computing prices server-side (240.8092ms)
  ✔ enforces RBAC on admin endpoints and sanitizes operator-shaped input (220.1755ms)
  ✔ temporarily locks account after 5 consecutive failed logins (647.8567ms)
  ✔ serves Security Dashboard assessment data, wishlist CRUD, sorting, and admin overview (225.7604ms)
  ✔ validates current password before allowing password change (587.7902ms)
  ✔ allows downloading generated Excel, CSV, and Markdown test reports safely (25.8962ms)
✔ Secure E-Commerce Application — Functional & Defensive Security Tests (2876.3412ms)
ℹ tests 9
ℹ suites 1
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5509.4252
```
