const express = require('express');
const bcrypt = require('bcryptjs');
const { repository } = require('../db/repository');
const {
  authLimiter,
  issueSessionCookies,
  clearSessionCookies,
  requireAuth,
  verifyCsrf
} = require('../middleware/security');
const { validateEmail, validatePassword, validateName } = require('../utils/validators');

const router = express.Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 10 * 60 * 1000;

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    const validName = validateName(name, 2, 80);
    if (!validName) {
      return res.status(400).json({ error: 'Name must be 2 to 80 valid characters.' });
    }

    const validEmail = validateEmail(email);
    if (!validEmail) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const passwordErr = validatePassword(password);
    if (passwordErr) {
      return res.status(400).json({ error: passwordErr });
    }

    const existing = await repository.findUserByEmail(validEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Role is strictly fixed to 'customer' to prevent privilege escalation via mass assignment
    const created = await repository.createUser({
      name: validName,
      email: validEmail,
      passwordHash,
      role: 'customer'
    });

    const csrfToken = issueSessionCookies(res, created);

    await repository.addSecurityLog({
      eventType: 'USER_REGISTERED',
      severity: 'INFO',
      userId: created._id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: `New customer registered: ${created.email}`
    });

    return res.status(201).json({
      user: {
        id: String(created._id),
        name: created.name,
        email: created.email,
        role: created.role
      },
      csrfToken
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const validEmail = validateEmail(email);
    if (!validEmail || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Valid email and password are required.' });
    }

    const user = await repository.findUserByEmail(validEmail);
    if (!user) {
      await repository.addSecurityLog({
        eventType: 'LOGIN_FAILURE',
        severity: 'WARN',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        details: `Failed login for unknown email: ${validEmail}`
      });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
      await repository.addSecurityLog({
        eventType: 'LOGIN_LOCKED_ATTEMPT',
        severity: 'WARN',
        userId: user._id,
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        details: 'Login attempt against temporarily locked account'
      });
      return res.status(423).json({ error: 'Account temporarily locked due to repeated failed attempts.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const lockUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_DURATION_MS) : null;
      await repository.updateUserAuthState(user._id, {
        failedLoginAttempts: lockUntil ? 0 : nextAttempts,
        lockUntil
      });

      await repository.addSecurityLog({
        eventType: 'LOGIN_FAILURE',
        severity: lockUntil ? 'HIGH' : 'WARN',
        userId: user._id,
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        details: lockUntil ? 'Account locked after repeated failed logins' : 'Invalid password provided'
      });

      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await repository.updateUserAuthState(user._id, { failedLoginAttempts: 0, lockUntil: null });
    }

    const csrfToken = issueSessionCookies(res, user);

    await repository.addSecurityLog({
      eventType: 'LOGIN_SUCCESS',
      severity: 'INFO',
      userId: user._id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: `User signed in (${user.role})`
    });

    return res.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role
      },
      csrfToken
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    clearSessionCookies(res);
    await repository.addSecurityLog({
      eventType: 'LOGOUT',
      severity: 'INFO',
      userId: req.user.id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: 'User logged out'
    });
    return res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({
    user: req.user,
    csrfToken: req.cookies && req.cookies.csrf_token ? req.cookies.csrf_token : null
  });
});

router.post('/change-password', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({ error: 'Current password is required.' });
    }
    const passwordErr = validatePassword(newPassword);
    if (passwordErr) {
      return res.status(400).json({ error: passwordErr });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must differ from current password.' });
    }

    const user = await repository.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      await repository.addSecurityLog({
        eventType: 'PASSWORD_CHANGE_FAILED',
        severity: 'WARN',
        userId: req.user.id,
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        details: 'Incorrect current password supplied during password change'
      });
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await repository.updateUserPassword(req.user.id, nextHash);

    await repository.addSecurityLog({
      eventType: 'PASSWORD_CHANGED',
      severity: 'INFO',
      userId: req.user.id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: 'User updated account password'
    });

    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
