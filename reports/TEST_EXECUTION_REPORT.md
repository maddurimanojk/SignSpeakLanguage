# Automated Test Execution Report

- **Project:** Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment
- **Run Timestamp (UTC):** 2026-12-09T18:20:32.724Z
- **Exit Code:** 0
- **Test Suite:** `tests/security.test.js`
- **Excel Workbook:** [test_execution_report.xlsx](./test_execution_report.xlsx)
- **CSV Table:** [test_execution_results.csv](./test_execution_results.csv)

## Execution Output

```text
▶ Secure E-Commerce Application — Functional & Defensive Security Tests
  ✔ sets hardened security headers and omits X-Powered-By (57.5934ms)
  ✔ prevents privilege escalation during registration and sets HttpOnly SameSite cookies (227.6301ms)
  ✔ enforces CSRF validation on authenticated state-changing requests (196.1723ms)
  ✔ completes Module 1 cart & simulated checkout while computing prices server-side (279.723ms)
  ✔ enforces RBAC on admin endpoints and sanitizes operator-shaped input (219.3996ms)
  ✔ temporarily locks account after 5 consecutive failed logins (616.6247ms)
  ✔ serves Security Dashboard assessment data, wishlist CRUD, sorting, and admin overview (219.7756ms)
  ✔ validates current password before allowing password change (539.4246ms)
  ✔ allows downloading generated Excel, CSV, and Markdown test reports safely (28.5805ms)
✔ Secure E-Commerce Application — Functional & Defensive Security Tests (2814.3041ms)
ℹ tests 9
ℹ suites 1
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5074.7371
```
