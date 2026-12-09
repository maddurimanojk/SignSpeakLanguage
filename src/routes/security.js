const fs = require('fs');
const path = require('path');
const express = require('express');
const env = require('../config/env');
const { repository, getDbMode } = require('../db/repository');

const router = express.Router();
const REPORTS_DIR = path.join(__dirname, '..', '..', 'reports');

const HARDENING_MATRIX = [
  {
    id: 'A01',
    category: 'A01:2021 — Broken Access Control',
    beforeRisk: 'Horizontal IDOR on order lookups; unguarded admin routes; role mass-assignment during signup.',
    afterDefense: 'Object-level ownership verification on orders, strict RBAC middleware, hardcoded customer registration role, and CSRF double-submit tokens.',
    location: 'src/routes/orders.js, src/routes/auth.js, src/middleware/security.js',
    status: 'Verified'
  },
  {
    id: 'A02',
    category: 'A02:2021 — Cryptographic Failures',
    beforeRisk: 'Plaintext credentials, weak secrets, or storing sensitive payment card details.',
    afterDefense: 'bcryptjs hashing (10 salt rounds), strong JWT secret, masked simulated card digits only (last 4), optional HTTPS/TLS server mode.',
    location: 'src/routes/auth.js, src/utils/validators.js, src/server.js',
    status: 'Verified'
  },
  {
    id: 'A03',
    category: 'A03:2021 — Injection & XSS',
    beforeRisk: 'NoSQL operator objects ($ne/$gt), unsafe regexes, or DOM innerHTML rendering.',
    afterDefense: 'Recursive input sanitizer stripping $/./__proto__, escaped regex search, strict validators, textContent DOM updates, and Helmet CSP.',
    location: 'src/middleware/security.js, src/db/repository.js, public/js/app.js',
    status: 'Verified'
  },
  {
    id: 'A04',
    category: 'A04:2021 — Insecure Design',
    beforeRisk: 'Client-supplied order totals or unbounded cart quantities.',
    afterDefense: 'Server-side price and stock recomputation from DB product records; cart quantities capped (1..50).',
    location: 'src/routes/orders.js, src/routes/cart.js',
    status: 'Verified'
  },
  {
    id: 'A05',
    category: 'A05:2021 — Security Misconfiguration',
    beforeRisk: 'Exposed X-Powered-By header, missing security headers, permissive CORS, verbose stack traces.',
    afterDefense: 'Disabled X-Powered-By, Helmet CSP & security headers, restrictive CORS, sanitized JSON error handler.',
    location: 'src/app.js, src/middleware/security.js',
    status: 'Verified'
  },
  {
    id: 'A07',
    category: 'A07:2021 — Identification & Authentication Failures',
    beforeRisk: 'Unthrottled login attempts, weak passwords, or tokens stored in localStorage.',
    afterDefense: 'Rate limiting (authLimiter), 5-failure temporary account lockout, password complexity rules, HttpOnly + SameSite=Strict JWT cookies.',
    location: 'src/routes/auth.js, src/middleware/security.js',
    status: 'Verified'
  },
  {
    id: 'A09',
    category: 'A09:2021 — Security Logging & Monitoring Failures',
    beforeRisk: 'No visibility into failed logins, CSRF rejections, or unauthorized access attempts.',
    afterDefense: 'Structured SecurityLog audit trail capturing auth, CSRF, RBAC, and IDOR events viewable in the Admin Dashboard.',
    location: 'src/db/repository.js, src/routes/admin.js',
    status: 'Verified'
  }
];

const TOOLCHAIN_GUIDE = [
  {
    tool: 'Kali Linux',
    phase: 'Isolated Test Environment',
    purpose: 'Provides the isolated host-only assessment environment targeting only the authorized local test instance.'
  },
  {
    tool: 'Nmap',
    phase: 'Module 2 — Port & Service Verification',
    purpose: 'Confirms only intended ports (3000/443 and localhost-bound MongoDB) are exposed: nmap -sV -p 3000,27017 127.0.0.1'
  },
  {
    tool: 'OWASP ZAP',
    phase: 'Module 2 & 3 — OWASP Top 10 Baseline Scan',
    purpose: 'Verifies presence of CSP, X-Content-Type-Options, Referrer-Policy, HttpOnly/SameSite cookies, and absence of X-Powered-By.'
  },
  {
    tool: 'Burp Suite (Community)',
    phase: 'Module 2 & 3 — Request & Access Control Inspection',
    purpose: 'Validates server-side total calculation, CSRF token enforcement, and 403 rejection on cross-user order access.'
  },
  {
    tool: 'SQLMap',
    phase: 'Module 3 — Query & Error Handling Verification',
    purpose: 'Confirms search and parameterised routes sanitize input cleanly without exposing DB errors or stack traces.'
  },
  {
    tool: 'Postman',
    phase: 'Module 1 & 3 — API Functional & Negative Verification',
    purpose: 'Validates auth, catalog, cart, simulated checkout, and negative RBAC/CSRF cases via docs/postman_collection.json.'
  }
];

router.get('/assessment', async (_req, res, next) => {
  try {
    const metrics = await repository.getOverviewMetrics();
    return res.json({
      projectTitle: 'Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment',
      environment: {
        nodeEnv: env.NODE_ENV,
        dbMode: getDbMode(),
        httpsEnabled: env.ENABLE_HTTPS,
        cookieSecure: env.COOKIE_SECURE
      },
      controlsSummary: {
        totalControls: HARDENING_MATRIX.length,
        verifiedControls: HARDENING_MATRIX.filter((c) => c.status === 'Verified').length,
        helmetCspActive: true,
        httpOnlySameSiteCookies: true,
        csrfDoubleSubmitActive: true,
        bcryptSaltRounds: 10,
        accountLockoutThreshold: 5
      },
      metrics: {
        totalProducts: metrics.totalProducts,
        totalOrders: metrics.totalOrders,
        totalSecurityEvents: metrics.totalSecurityEvents,
        severityCounts: metrics.severityCounts,
        eventCounts: metrics.eventCounts
      },
      hardeningMatrix: HARDENING_MATRIX,
      toolchainGuide: TOOLCHAIN_GUIDE
    });
  } catch (err) {
    return next(err);
  }
});

const REPORT_DOWNLOADS = {
  excel: {
    filename: 'test_execution_report.xlsx',
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  },
  csv: {
    filename: 'test_execution_results.csv',
    contentType: 'text/csv; charset=utf-8'
  },
  markdown: {
    filename: 'TEST_EXECUTION_REPORT.md',
    contentType: 'text/markdown; charset=utf-8'
  }
};

router.get('/reports/:format', (req, res) => {
  const entry = REPORT_DOWNLOADS[req.params.format];
  if (!entry) {
    return res.status(404).json({ error: 'Report format not found.' });
  }
  const filePath = path.join(REPORTS_DIR, entry.filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Report file has not been generated yet. Run npm run report.' });
  }
  res.setHeader('Content-Type', entry.contentType);
  return res.download(filePath, entry.filename);
});

module.exports = router;
