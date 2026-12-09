const bcrypt = require('bcryptjs');

const DEFAULT_PRODUCTS = [
  {
    name: 'Hardware Security Key (FIDO2 USB-C)',
    description: 'Phishing-resistant two-factor authentication key supporting WebAuthn and FIDO2 protocols.',
    category: 'Security Hardware',
    price: 49.99,
    stock: 35,
    imageUrl: '/assets/security-key.svg'
  },
  {
    name: 'Mechanical Developer Keyboard',
    description: 'Compact 75% tactile mechanical keyboard with programmable QMK firmware and braided USB-C cable.',
    category: 'Electronics',
    price: 119.00,
    stock: 20,
    imageUrl: '/assets/keyboard.svg'
  },
  {
    name: 'RFID Blocking Travel Wallet',
    description: 'Minimalist aluminium-lined wallet engineered to shield contactless smart cards from unauthorized scans.',
    category: 'Accessories',
    price: 29.50,
    stock: 50,
    imageUrl: '/assets/wallet.svg'
  },
  {
    name: 'Encrypted NVMe External SSD (1TB)',
    description: 'Hardware AES-256 XTS encrypted portable SSD with USB 3.2 Gen 2 high-speed transfer.',
    category: 'Storage',
    price: 149.99,
    stock: 15,
    imageUrl: '/assets/ssd.svg'
  },
  {
    name: 'Web Application Security Handbook',
    description: 'Practical reference guide covering OWASP Top 10 defensive architecture, input validation, and session hardening.',
    category: 'Books',
    price: 39.00,
    stock: 40,
    imageUrl: '/assets/book.svg'
  },
  {
    name: 'Privacy Screen Filter (14-inch)',
    description: 'Micro-louver anti-glare laptop display filter limiting side viewing angles to protect sensitive data.',
    category: 'Accessories',
    price: 34.99,
    stock: 28,
    imageUrl: '/assets/privacy-filter.svg'
  },
  {
    name: 'USB-C Data Blocker Adapter',
    description: 'Power-only charging adapter that physically disconnects USB data lines to prevent juice-jacking attacks.',
    category: 'Security Hardware',
    price: 14.99,
    stock: 60,
    imageUrl: '/assets/security-key.svg'
  },
  {
    name: 'Network Traffic & Packet Analysis Guide',
    description: 'Comprehensive lab manual covering Nmap reconnaissance, HTTP request inspection, and TLS verification.',
    category: 'Books',
    price: 44.50,
    stock: 4,
    imageUrl: '/assets/book.svg'
  },
  {
    name: 'Webcam Privacy Shutter Pack (3x)',
    description: 'Ultra-thin sliding camera covers compatible with laptops, tablets, and external monitors.',
    category: 'Accessories',
    price: 9.99,
    stock: 80,
    imageUrl: '/assets/privacy-filter.svg'
  }
];

async function getInitialUsers() {
  const customerHash = await bcrypt.hash('Customer@123', 10);
  const adminHash = await bcrypt.hash('AdminSecure@123', 10);
  return [
    {
      name: 'Authorized Customer',
      email: 'customer@shop.test',
      passwordHash: customerHash,
      role: 'customer',
      failedLoginAttempts: 0,
      lockUntil: null
    },
    {
      name: 'System Administrator',
      email: 'admin@shop.test',
      passwordHash: adminHash,
      role: 'admin',
      failedLoginAttempts: 0,
      lockUntil: null
    }
  ];
}

module.exports = {
  DEFAULT_PRODUCTS,
  getInitialUsers
};
