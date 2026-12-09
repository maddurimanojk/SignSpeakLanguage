const crypto = require('crypto');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { sanitizeValue } = require('../utils/validators');
const { repository } = require('../db/repository');

const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: env.ENABLE_HTTPS ? [] : null
    }
  },
  strictTransportSecurity: env.ENABLE_HTTPS ? { maxAge: 31536000, includeSubDomains: true } : false,
  crossOriginEmbedderPolicy: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
});

function sanitizeRequestInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeValue(req.query);
    req.cleanQuery = cleanQuery;
  } else {
    req.cleanQuery = {};
  }
  next();
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: async (req, res) => {
    await repository.addSecurityLog({
      eventType: 'RATE_LIMIT_EXCEEDED',
      severity: 'WARN',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: 'Authentication rate limit exceeded'
    });
    res.status(429).json({ error: 'Too many authentication attempts. Please try again later.' });
  }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
});

function issueSessionCookies(res, user) {
  const token = jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role
    },
    env.JWT_SECRET,
    { expiresIn: '2h', issuer: 'secure-ecommerce-app' }
  );

  const csrfToken = crypto.randomBytes(24).toString('hex');

  res.cookie('session_token', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.COOKIE_SECURE,
    maxAge: 2 * 60 * 60 * 1000,
    path: '/'
  });

  // Double-submit CSRF cookie readable by same-origin frontend JS
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    sameSite: 'strict',
    secure: env.COOKIE_SECURE,
    maxAge: 2 * 60 * 60 * 1000,
    path: '/'
  });

  return csrfToken;
}

function clearSessionCookies(res) {
  res.clearCookie('session_token', { path: '/' });
  res.clearCookie('csrf_token', { path: '/' });
}

async function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.session_token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { issuer: 'secure-ecommerce-app' });
    const user = await repository.findUserById(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Invalid session.' });
    }
    req.user = {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid.' });
  }
}

function verifyCsrf(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }
  const cookieToken = req.cookies && req.cookies.csrf_token;
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    repository.addSecurityLog({
      eventType: 'CSRF_VALIDATION_FAILED',
      severity: 'HIGH',
      userId: req.user ? req.user.id : null,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: 'Missing or mismatched CSRF token'
    }).catch(() => {});
    return res.status(403).json({ error: 'Invalid or missing CSRF token.' });
  }
  return next();
}

function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      await repository.addSecurityLog({
        eventType: 'ACCESS_DENIED',
        severity: 'HIGH',
        userId: req.user ? req.user.id : null,
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        details: `Role ${req.user ? req.user.role : 'anonymous'} attempted restricted access`
      });
      return res.status(403).json({ error: 'Forbidden: insufficient permissions.' });
    }
    return next();
  };
}

function errorHandler(err, req, res, _next) {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }
  repository.addSecurityLog({
    eventType: 'SERVER_ERROR',
    severity: 'WARN',
    userId: req.user ? req.user.id : null,
    ip: req.ip,
    method: req.method,
    path: req.originalUrl,
    details: 'Handled unexpected application error'
  }).catch(() => {});
  return res.status(500).json({ error: 'An internal error occurred.' });
}

module.exports = {
  securityHeaders,
  sanitizeRequestInputs,
  authLimiter,
  apiLimiter,
  issueSessionCookies,
  clearSessionCookies,
  requireAuth,
  verifyCsrf,
  requireRole,
  errorHandler
};
