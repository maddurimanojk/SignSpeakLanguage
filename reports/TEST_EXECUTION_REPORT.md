# Automated Test Execution Report

- **Project:** Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment
- **Run Timestamp (UTC):** 2026-12-09T18:24:24.860Z
- **Exit Code:** 0
- **Test Suite:** `tests/security.test.js`
- **Excel Workbook:** [test_execution_report.xlsx](./test_execution_report.xlsx)
- **CSV Table:** [test_execution_results.csv](./test_execution_results.csv)

## Execution Output

```text
▶ Secure E-Commerce Application — Functional & Defensive Security Tests
  ✔ sets hardened security headers and omits X-Powered-By (61.2646ms)
  ✔ prevents privilege escalation during registration and sets HttpOnly SameSite cookies (188.8236ms)
  ✔ enforces CSRF validation on authenticated state-changing requests (119.0241ms)
  ✔ completes Module 1 cart & simulated checkout while computing prices server-side (290.1516ms)
  ✔ enforces RBAC on admin endpoints and sanitizes operator-shaped input (251.2237ms)
  ✔ temporarily locks account after 5 consecutive failed logins (639.6006ms)
  ✔ serves Security Dashboard assessment data, wishlist CRUD, sorting, and admin overview (237.591ms)
  ✔ validates current password before allowing password change (528.5614ms)
  ✔ allows downloading generated Excel, CSV, and Markdown test reports safely (22.9394ms)
✔ Secure E-Commerce Application — Functional & Defensive Security Tests (2785.3078ms)
ℹ tests 9
ℹ suites 1
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5069.281
```
