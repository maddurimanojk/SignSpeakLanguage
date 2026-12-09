const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const SAFE_TEXT_REGEX = /^[\w\s.,!?@#$%&*()\-+:/'"]{1,500}$/;

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Recursively removes keys that could trigger NoSQL operator injection ($...) or prototype pollution.
 */
function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (isPlainObject(value)) {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (
        key.startsWith('$') ||
        key.includes('.') ||
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue;
      }
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

function validateEmail(email) {
  if (typeof email !== 'string') return null;
  const normalized = email.trim().toLowerCase();
  if (normalized.length > 120 || !EMAIL_REGEX.test(normalized)) return null;
  return normalized;
}

function validatePassword(password) {
  if (typeof password !== 'string') return 'Password must be a string.';
  if (password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and numeric characters.';
  }
  return null;
}

function validateName(name, minLen = 2, maxLen = 80) {
  if (typeof name !== 'string') return null;
  const trimmed = name.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return null;
  if (/[<>]/.test(trimmed)) return null;
  return trimmed;
}

function validatePositiveInt(val, min = 1, max = 50) {
  const num = Number(val);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function validatePrice(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0.01 || num > 1000000) return null;
  return Math.round(num * 100) / 100;
}

function validateSearchQuery(q) {
  if (typeof q !== 'string') return '';
  return q.trim().slice(0, 80).replace(/[^\w\s\-]/g, '');
}

function validateSafeText(val, maxLen = 400) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  if (/[<>]/.test(trimmed) || !SAFE_TEXT_REGEX.test(trimmed)) return null;
  return trimmed;
}

function validateShippingAddress(addr) {
  if (!isPlainObject(addr)) return null;
  const fullName = validateName(addr.fullName, 2, 80);
  const street = validateSafeText(addr.street, 150);
  const city = validateName(addr.city, 2, 60);
  const postalCode = typeof addr.postalCode === 'string' && /^[A-Za-z0-9\-\s]{3,12}$/.test(addr.postalCode.trim())
    ? addr.postalCode.trim()
    : null;
  if (!fullName || !street || !city || !postalCode) return null;
  return { fullName, street, city, postalCode };
}

function validateSimulatedPayment(payment) {
  if (!isPlainObject(payment)) return null;
  const allowedMethods = ['MOCK_CARD', 'MOCK_UPI', 'MOCK_WALLET'];
  if (!allowedMethods.includes(payment.method)) return null;
  const cardDigits = typeof payment.testCardNumber === 'string'
    ? payment.testCardNumber.replace(/\s+/g, '')
    : '4242424242424242';
  if (payment.method === 'MOCK_CARD' && !/^\d{12,19}$/.test(cardDigits)) {
    return null;
  }
  const last4 = cardDigits.slice(-4);
  return {
    method: payment.method,
    maskedCard: payment.method === 'MOCK_CARD' ? `****-****-****-${last4}` : 'SIMULATED-TEST-TOKEN'
  };
}

module.exports = {
  isPlainObject,
  sanitizeValue,
  validateEmail,
  validatePassword,
  validateName,
  validatePositiveInt,
  validatePrice,
  validateSearchQuery,
  validateSafeText,
  validateShippingAddress,
  validateSimulatedPayment
};
