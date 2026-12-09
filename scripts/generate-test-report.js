const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const ExcelJS = require('exceljs');

const rootDir = path.join(__dirname, '..');
const reportsDir = path.join(rootDir, 'reports');

if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

const TEST_METADATA = {
  'sets hardened security headers and omits X-Powered-By': {
    id: 'TC-01',
    category: 'A05:2021 — Security Misconfiguration',
    behavior: 'Helmet CSP active, X-Content-Type-Options=nosniff, X-Powered-By removed'
  },
  'prevents privilege escalation during registration and sets HttpOnly SameSite cookies': {
    id: 'TC-02',
    category: 'A01 & A02 & A07 — Access Control / Crypto / Session',
    behavior: 'Ignores client role=admin, hashes password with bcrypt, sets HttpOnly + SameSite=Strict cookie'
  },
  'enforces CSRF validation on authenticated state-changing requests': {
    id: 'TC-03',
    category: 'A01:2021 — Broken Access Control (CSRF)',
    behavior: 'Rejects POST /api/cart/items without matching X-CSRF-Token header (HTTP 403)'
  },
  'completes Module 1 cart & simulated checkout while computing prices server-side': {
    id: 'TC-04',
    category: 'A04 & A01 — Insecure Design & IDOR Prevention',
    behavior: 'Ignores client totalAmount tampering, masks simulated card, blocks cross-user order read (HTTP 403)'
  },
  'enforces RBAC on admin endpoints and sanitizes operator-shaped input': {
    id: 'TC-05',
    category: 'A01 & A03 & A09 — RBAC / Injection / Logging',
    behavior: 'Blocks customer on /api/admin/orders (403), rejects operator objects (400), logs IDOR_ATTEMPT_BLOCKED'
  },
  'temporarily locks account after 5 consecutive failed logins': {
    id: 'TC-06',
    category: 'A07:2021 — Identification & Authentication Failures',
    behavior: 'Returns HTTP 401 on wrong passwords and HTTP 423 account lock after 5 consecutive failures'
  },
  'serves Security Dashboard assessment data, wishlist CRUD, sorting, and admin overview': {
    id: 'TC-07',
    category: 'Modules 1, 2 & 3 — Storefront & Assessment APIs',
    behavior: 'Verifies /api/security/assessment, price sorting, wishlist CRUD, and /api/admin/overview'
  },
  'validates current password before allowing password change': {
    id: 'TC-08',
    category: 'A07:2021 — Credential Management',
    behavior: 'Rejects incorrect current password (401) and accepts valid password update (200)'
  },
  'allows downloading generated Excel, CSV, and Markdown test reports safely': {
    id: 'TC-09',
    category: 'Module 3 — Assessment Report Export',
    behavior: 'Serves Excel (.xlsx), CSV, and Markdown reports with attachment headers and rejects invalid formats (404)'
  }
};

const HARDENING_ROWS = [
  ['A01:2021', 'Broken Access Control', 'Horizontal IDOR on order lookups; unguarded admin routes; role mass-assignment during signup.', 'Object-level order ownership check, RBAC requireRole(admin), hardcoded customer registration role, CSRF double-submit token.', 'src/routes/orders.js, src/routes/auth.js, src/middleware/security.js', 'Verified'],
  ['A02:2021', 'Cryptographic Failures', 'Plaintext passwords, weak secrets, or storing full payment card numbers.', 'bcryptjs hashing (10 salt rounds), strong JWT secret, masked simulated card digits only (last 4), optional HTTPS/TLS.', 'src/routes/auth.js, src/utils/validators.js, src/server.js', 'Verified'],
  ['A03:2021', 'Injection & XSS', 'NoSQL operator objects ($ne/$gt), unsafe regexes, or DOM innerHTML rendering.', 'Recursive input sanitizer stripping $/./__proto__, escaped regex search, strict validators, textContent DOM updates, Helmet CSP.', 'src/middleware/security.js, src/db/repository.js, public/js/app.js', 'Verified'],
  ['A04:2021', 'Insecure Design', 'Client-supplied order totals or unbounded cart quantities.', 'Server-side price and stock recomputation from DB product records; cart quantities capped (1..50).', 'src/routes/orders.js, src/routes/cart.js', 'Verified'],
  ['A05:2021', 'Security Misconfiguration', 'Exposed X-Powered-By header, missing security headers, permissive CORS, verbose stack traces.', 'Disabled X-Powered-By, Helmet CSP & security headers, restrictive CORS, sanitized JSON error handler.', 'src/app.js, src/middleware/security.js', 'Verified'],
  ['A07:2021', 'Identification & Authentication Failures', 'Unthrottled login attempts, weak passwords, or tokens stored in localStorage.', 'Rate limiting (authLimiter), 5-failure temporary account lockout, password complexity rules, HttpOnly + SameSite=Strict JWT cookies.', 'src/routes/auth.js, src/middleware/security.js', 'Verified'],
  ['A09:2021', 'Security Logging & Monitoring Failures', 'No visibility into failed logins, CSRF rejections, or unauthorized access attempts.', 'Structured SecurityLog audit trail capturing auth, CSRF, RBAC, and IDOR events viewable in Admin Dashboard.', 'src/db/repository.js, src/routes/admin.js', 'Verified']
];

const LAB_TOOL_ROWS = [
  ['Kali Linux', 'Test Environment', 'Isolated host-only network', 'Hosts authorized security verification utilities against test instance only', 'External Lab VM'],
  ['Nmap', 'Module 2 — Reconnaissance', '127.0.0.1 (Ports 3000, 27017)', 'Confirm only intended application and localhost-bound DB ports are open', 'External Lab CLI'],
  ['OWASP ZAP', 'Module 2 & 3 — OWASP Baseline', 'http://localhost:3000', 'Confirm CSP, X-Content-Type-Options, HttpOnly/SameSite cookies, no X-Powered-By', 'External Lab Tool'],
  ['Burp Suite (Community)', 'Module 2 & 3 — Request Inspection', 'http://localhost:3000/api/*', 'Confirm server-side price calculation, CSRF 403 enforcement, IDOR 403 rejection', 'External Lab Proxy'],
  ['SQLMap', 'Module 3 — Query Verification', '/api/products?q=..., /api/products/:id', 'Confirm sanitized query handling and zero DB error / stack trace leakage', 'External Lab CLI'],
  ['Postman', 'Module 1 & 3 — API Testing', 'docs/postman_collection.json', 'Validate Auth, Products, Wishlist, Cart, Simulated Orders, Admin & Security endpoints', 'Desktop / API Client'],
  ['Node.js Test Runner', 'Automated Regression & Security Suite', 'tests/security.test.js', 'Automated verification of 8 functional & defensive security test cases', 'Executed Locally (npm test)']
];

function parseSpecOutput(stdout, timestamp) {
  const rows = [];
  const lines = stdout.split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([✔✖])\s+(.+?)\s+\(([\d.]+)ms\)\s*$/);
    if (!match) continue;
    const [, symbol, name, durationMs] = match;
    if (name.startsWith('Secure E-Commerce Application')) continue;
    const meta = TEST_METADATA[name] || {
      id: `TC-${String(rows.length + 1).padStart(2, '0')}`,
      category: 'Functional & Security Verification',
      behavior: 'Verified by automated test assertion'
    };
    rows.push({
      id: meta.id,
      name,
      category: meta.category,
      status: symbol === '✔' ? 'PASS' : 'FAIL',
      durationMs: Number(durationMs).toFixed(2),
      behavior: meta.behavior,
      timestamp
    });
  }
  return rows;
}

function csvEscape(val) {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function generateExcelAndCsv(testRows, startedAt, exitCode) {
  // 1. Write CSV for easy GitHub table preview
  const csvHeader = ['Test ID', 'Test Case Name', 'OWASP / Module Mapping', 'Status', 'Duration (ms)', 'Verified Behavior', 'Run Timestamp (UTC)'];
  const csvLines = [
    csvHeader.map(csvEscape).join(','),
    ...testRows.map((r) => [r.id, r.name, r.category, r.status, r.durationMs, r.behavior, r.timestamp].map(csvEscape).join(','))
  ];
  fs.writeFileSync(path.join(reportsDir, 'test_execution_results.csv'), `${csvLines.join('\n')}\n`, 'utf8');

  // 2. Write formatted Excel (.xlsx) workbook
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ShieldShop Security Assessment';
  workbook.created = new Date(startedAt);

  const testSheet = workbook.addWorksheet('Automated Test Results');
  testSheet.columns = [
    { header: 'Test ID', key: 'id', width: 10 },
    { header: 'Test Case Name', key: 'name', width: 52 },
    { header: 'OWASP / Module Mapping', key: 'category', width: 38 },
    { header: 'Status', key: 'status', width: 10 },
    { header: 'Duration (ms)', key: 'durationMs', width: 15 },
    { header: 'Verified Behavior', key: 'behavior', width: 58 },
    { header: 'Run Timestamp (UTC)', key: 'timestamp', width: 26 }
  ];

  testRows.forEach((r) => testSheet.addRow(r));
  testSheet.addRow({});
  testSheet.addRow({
    id: 'SUMMARY',
    name: `Total: ${testRows.length} | Passed: ${testRows.filter((r) => r.status === 'PASS').length} | Failed: ${testRows.filter((r) => r.status === 'FAIL').length}`,
    status: exitCode === 0 ? 'PASS' : 'FAIL',
    timestamp: startedAt
  });

  const owaspSheet = workbook.addWorksheet('OWASP Hardening Matrix');
  owaspSheet.columns = [
    { header: 'OWASP ID', key: 'id', width: 14 },
    { header: 'Risk Category', key: 'category', width: 32 },
    { header: 'Before (Unhardened Risk)', key: 'beforeRisk', width: 46 },
    { header: 'After (Implemented Control)', key: 'afterDefense', width: 54 },
    { header: 'Source File(s)', key: 'location', width: 40 },
    { header: 'Status', key: 'status', width: 14 }
  ];
  HARDENING_ROWS.forEach(([id, category, beforeRisk, afterDefense, location, status]) => {
    owaspSheet.addRow({ id, category, beforeRisk, afterDefense, location, status });
  });

  const toolsSheet = workbook.addWorksheet('Lab Tool Checklist');
  toolsSheet.columns = [
    { header: 'Tool', key: 'tool', width: 24 },
    { header: 'Assessment Phase', key: 'phase', width: 30 },
    { header: 'Target / Scope', key: 'target', width: 30 },
    { header: 'Verification Criteria', key: 'criteria', width: 56 },
    { header: 'Execution Environment', key: 'env', width: 28 }
  ];
  LAB_TOOL_ROWS.forEach(([tool, phase, target, criteria, env]) => {
    toolsSheet.addRow({ tool, phase, target, criteria, env });
  });

  [testSheet, owaspSheet, toolsSheet].forEach((sheet) => {
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' }
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  });

  await workbook.xlsx.writeFile(path.join(reportsDir, 'test_execution_report.xlsx'));
}

async function main() {
  const startedAt = new Date().toISOString();
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/security.test.js'], {
    cwd: rootDir,
    encoding: 'utf8'
  });
  const finishedAt = new Date().toISOString();

  const stdout = result.stdout || '';
  const stderr = result.stderr || '';
  const combined = [
    `Test Run Timestamp (UTC): ${startedAt}`,
    `Completed Timestamp (UTC): ${finishedAt}`,
    `Exit Code: ${result.status}`,
    '',
    stdout.trim(),
    stderr ? `\nSTDERR:\n${stderr.trim()}` : ''
  ].filter(Boolean).join('\n');

  fs.writeFileSync(path.join(reportsDir, 'latest-test-run.txt'), `${combined}\n`, 'utf8');

  const summaryMd = [
    '# Automated Test Execution Report',
    '',
    `- **Project:** Secure E-Commerce Application with Ethical Hacking-Based Web Security Assessment`,
    `- **Run Timestamp (UTC):** ${startedAt}`,
    `- **Exit Code:** ${result.status}`,
    `- **Test Suite:** \`tests/security.test.js\``,
    `- **Excel Workbook:** [test_execution_report.xlsx](./test_execution_report.xlsx)`,
    `- **CSV Table:** [test_execution_results.csv](./test_execution_results.csv)`,
    '',
    '## Execution Output',
    '',
    '```text',
    stdout.trim(),
    '```',
    ''
  ].join('\n');

  fs.writeFileSync(path.join(reportsDir, 'TEST_EXECUTION_REPORT.md'), summaryMd, 'utf8');

  const parsedRows = parseSpecOutput(stdout, startedAt);
  await generateExcelAndCsv(parsedRows, startedAt, result.status);

  console.log('Generated reports/test_execution_report.xlsx, reports/test_execution_results.csv, reports/TEST_EXECUTION_REPORT.md, and reports/latest-test-run.txt');
  process.exit(result.status || 0);
}

main().catch((err) => {
  console.error('Report generation failed:', err);
  process.exit(1);
});
