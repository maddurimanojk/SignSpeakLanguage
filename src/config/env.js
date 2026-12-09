require('dotenv').config();
const crypto = require('crypto');

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = parseInt(process.env.PORT || '3000', 10);
const DB_MODE = (process.env.DB_MODE || 'local').toLowerCase();
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/secure_ecommerce';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  if (NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set and at least 32 characters in production.');
  }
  // Ephemeral strong random secret for local development/testing when .env is not configured
  jwtSecret = crypto.randomBytes(32).toString('hex');
}

module.exports = {
  NODE_ENV,
  PORT,
  DB_MODE,
  MONGO_URI,
  JWT_SECRET: jwtSecret,
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || NODE_ENV === 'production',
  ENABLE_HTTPS: process.env.ENABLE_HTTPS === 'true',
  SSL_KEY_PATH: process.env.SSL_KEY_PATH || './certs/server.key',
  SSL_CERT_PATH: process.env.SSL_CERT_PATH || './certs/server.cert',
  AUTH_RATE_LIMIT_MAX: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '25', 10)
};
