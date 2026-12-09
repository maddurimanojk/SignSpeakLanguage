# Automated Test Execution Report

- **Project:** Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment
- **Run Timestamp (UTC):** 2026-12-09T17:34:03.954Z
- **Exit Code:** 0
- **Test Suite:** `tests/security.test.js`
- **Excel Workbook:** [test_execution_report.xlsx](./test_execution_report.xlsx)
- **CSV Table:** [test_execution_results.csv](./test_execution_results.csv)

## Execution Output

```text
▶ Secure E-Commerce Application — Functional & Defensive Security Tests
  ✔ sets hardened security headers and omits X-Powered-By (67.8191ms)
  ✔ prevents privilege escalation during registration and sets HttpOnly SameSite cookies (220.0049ms)
  ✔ enforces CSRF validation on authenticated state-changing requests (149.9911ms)
  ✔ completes Module 1 cart & simulated checkout while computing prices server-side (268.0679ms)
  ✔ enforces RBAC on admin endpoints and sanitizes operator-shaped input (334.9359ms)
  ✔ temporarily locks account after 5 consecutive failed logins (865.3765ms)
  ✔ serves Security Dashboard assessment data, wishlist CRUD, sorting, and admin overview (283.6724ms)
  ✔ validates current password before allowing password change (667.837ms)
  ✔ allows downloading generated Excel, CSV, and Markdown test reports safely (26.9638ms)
✔ Secure E-Commerce Application — Functional & Defensive Security Tests (3429.2075ms)
ℹ tests 9
ℹ suites 1
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6601.9027
```
