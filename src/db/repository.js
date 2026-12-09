const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { User, Product, Cart, Order, SecurityLog, Wishlist } = require('../models/schemas');
const { DEFAULT_PRODUCTS, getInitialUsers } = require('./seedData');
const env = require('../config/env');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

class LocalStore {
  constructor() {
    this.users = [];
    this.products = [];
    this.carts = [];
    this.orders = [];
    this.logs = [];
    this.wishlists = [];
    this.initialized = false;
    this.persist = false;
  }

  saveToDisk() {
    if (!this.persist) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const snapshot = {
      users: this.users,
      products: this.products,
      carts: this.carts,
      orders: this.orders,
      logs: this.logs,
      wishlists: this.wishlists
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(snapshot, null, 2), 'utf8');
  }

  async init(persist = true) {
    this.persist = persist;
    if (this.initialized) return;

    if (this.persist && fs.existsSync(STORE_FILE)) {
      try {
        const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
        this.users = Array.isArray(raw.users) ? raw.users : [];
        this.products = Array.isArray(raw.products) ? raw.products : [];
        this.carts = Array.isArray(raw.carts) ? raw.carts : [];
        this.orders = Array.isArray(raw.orders) ? raw.orders : [];
        this.logs = Array.isArray(raw.logs) ? raw.logs : [];
        this.wishlists = Array.isArray(raw.wishlists) ? raw.wishlists : [];
        if (this.users.length > 0 && this.products.length > 0) {
          this.initialized = true;
          return;
        }
      } catch {
        // Fall through to fresh initialization if store file is unreadable
      }
    }

    const users = await getInitialUsers();
    this.users = users.map((u) => ({ _id: newId(), ...u, createdAt: new Date().toISOString() }));
    this.products = DEFAULT_PRODUCTS.map((p) => ({ _id: newId(), ...p, createdAt: new Date().toISOString() }));
    this.carts = [];
    this.orders = [];
    this.logs = [];
    this.wishlists = [];
    this.initialized = true;
    this.saveToDisk();
  }

  async reset() {
    this.users = [];
    this.products = [];
    this.carts = [];
    this.orders = [];
    this.logs = [];
    this.wishlists = [];
    this.initialized = false;
    await this.init(this.persist);
  }
}

const localStore = new LocalStore();
let activeMode = env.DB_MODE === 'mongodb' ? 'mongodb' : (env.DB_MODE === 'memory' ? 'memory' : 'local');

async function initDatabase(overrideMode) {
  const mode = overrideMode || env.DB_MODE;
  if (mode === 'mongodb') {
    await mongoose.connect(env.MONGO_URI);
    activeMode = 'mongodb';
    await seedMongoIfEmpty();
  } else if (mode === 'memory') {
    await localStore.init(false);
    activeMode = 'memory';
  } else {
    await localStore.init(true);
    activeMode = 'local';
  }
  return activeMode;
}

async function seedMongoIfEmpty() {
  const productCount = await Product.countDocuments();
  if (productCount === 0) {
    await Product.insertMany(DEFAULT_PRODUCTS);
  }
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const initialUsers = await getInitialUsers();
    await User.insertMany(initialUsers);
  }
}

async function resetDatabase() {
  if (activeMode === 'mongodb') {
    await Promise.all([
      User.deleteMany({}),
      Product.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
      SecurityLog.deleteMany({}),
      Wishlist.deleteMany({})
    ]);
    await seedMongoIfEmpty();
  } else {
    await localStore.reset();
  }
}

function getDbMode() {
  return activeMode;
}

function sortProductsList(items, sort) {
  const list = [...items];
  if (sort === 'price_asc') {
    list.sort((a, b) => a.price - b.price);
  } else if (sort === 'price_desc') {
    list.sort((a, b) => b.price - a.price);
  } else if (sort === 'name_asc') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  return list;
}

const repository = {
  // Users
  async findUserByEmail(email) {
    const normalized = String(email).toLowerCase();
    if (activeMode === 'mongodb') {
      return User.findOne({ email: normalized }).lean();
    }
    const found = localStore.users.find((u) => u.email === normalized);
    return found ? clone(found) : null;
  },

  async findUserById(id) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return User.findById(id).lean();
    }
    const found = localStore.users.find((u) => u._id === String(id));
    return found ? clone(found) : null;
  },

  async createUser({ name, email, passwordHash, role = 'customer' }) {
    const doc = {
      name,
      email: email.toLowerCase(),
      passwordHash,
      role,
      failedLoginAttempts: 0,
      lockUntil: null,
      createdAt: new Date().toISOString()
    };
    if (activeMode === 'mongodb') {
      const created = await User.create(doc);
      return created.toObject();
    }
    const memDoc = { _id: newId(), ...doc };
    localStore.users.push(memDoc);
    localStore.saveToDisk();
    return clone(memDoc);
  },

  async updateUserAuthState(id, { failedLoginAttempts, lockUntil }) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return;
      await User.updateOne({ _id: id }, { $set: { failedLoginAttempts, lockUntil } });
      return;
    }
    const user = localStore.users.find((u) => u._id === String(id));
    if (user) {
      user.failedLoginAttempts = failedLoginAttempts;
      user.lockUntil = lockUntil;
      localStore.saveToDisk();
    }
  },

  async updateUserPassword(id, passwordHash) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await User.updateOne({ _id: id }, { $set: { passwordHash } });
      return res.modifiedCount > 0;
    }
    const user = localStore.users.find((u) => u._id === String(id));
    if (!user) return false;
    user.passwordHash = passwordHash;
    localStore.saveToDisk();
    return true;
  },

  // Products
  async listProducts({ q = '', category = '', sort = 'newest' } = {}) {
    if (activeMode === 'mongodb') {
      const filter = {};
      if (q) {
        const safePattern = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ name: safePattern }, { description: safePattern }];
      }
      if (category && category !== 'All') {
        filter.category = category;
      }
      const sortOption = sort === 'price_asc'
        ? { price: 1 }
        : sort === 'price_desc'
          ? { price: -1 }
          : sort === 'name_asc'
            ? { name: 1 }
            : { createdAt: -1 };
      return Product.find(filter).sort(sortOption).lean();
    }
    const qLower = q.toLowerCase();
    const filtered = localStore.products
      .filter((p) => {
        const matchesQuery =
          !qLower ||
          p.name.toLowerCase().includes(qLower) ||
          p.description.toLowerCase().includes(qLower);
        const matchesCategory = !category || category === 'All' || p.category === category;
        return matchesQuery && matchesCategory;
      })
      .map(clone);
    return sortProductsList(filtered, sort);
  },

  async findProductById(id) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return Product.findById(id).lean();
    }
    const found = localStore.products.find((p) => p._id === String(id));
    return found ? clone(found) : null;
  },

  async createProduct(data) {
    if (activeMode === 'mongodb') {
      const created = await Product.create(data);
      return created.toObject();
    }
    const memDoc = { _id: newId(), ...data, createdAt: new Date().toISOString() };
    localStore.products.unshift(memDoc);
    localStore.saveToDisk();
    return clone(memDoc);
  },

  async updateProduct(id, updates) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return Product.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true }).lean();
    }
    const idx = localStore.products.findIndex((p) => p._id === String(id));
    if (idx === -1) return null;
    localStore.products[idx] = { ...localStore.products[idx], ...updates };
    localStore.saveToDisk();
    return clone(localStore.products[idx]);
  },

  async deleteProduct(id) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await Product.findByIdAndDelete(id);
      return Boolean(res);
    }
    const idx = localStore.products.findIndex((p) => p._id === String(id));
    if (idx === -1) return false;
    localStore.products.splice(idx, 1);
    localStore.saveToDisk();
    return true;
  },

  async decrementStock(id, quantity) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await Product.findOneAndUpdate(
        { _id: id, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );
      return Boolean(res);
    }
    const product = localStore.products.find((p) => p._id === String(id));
    if (!product || product.stock < quantity) return false;
    product.stock -= quantity;
    localStore.saveToDisk();
    return true;
  },

  // Cart
  async getCart(userId) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(userId)) return { userId, items: [] };
      const cart = await Cart.findOne({ userId }).lean();
      return cart || { userId, items: [] };
    }
    const cart = localStore.carts.find((c) => c.userId === String(userId));
    return cart ? clone(cart) : { userId: String(userId), items: [] };
  },

  async saveCart(userId, items) {
    if (activeMode === 'mongodb') {
      const updated = await Cart.findOneAndUpdate(
        { userId },
        { $set: { items, updatedAt: new Date() } },
        { upsert: true, new: true }
      ).lean();
      return updated;
    }
    const uid = String(userId);
    const existing = localStore.carts.find((c) => c.userId === uid);
    if (existing) {
      existing.items = clone(items);
      existing.updatedAt = new Date().toISOString();
      localStore.saveToDisk();
      return clone(existing);
    }
    const created = { _id: newId(), userId: uid, items: clone(items), updatedAt: new Date().toISOString() };
    localStore.carts.push(created);
    localStore.saveToDisk();
    return clone(created);
  },

  // Wishlist
  async getWishlist(userId) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(userId)) return [];
      const wl = await Wishlist.findOne({ userId }).lean();
      return wl ? wl.productIds.map(String) : [];
    }
    const wl = localStore.wishlists.find((w) => w.userId === String(userId));
    return wl ? [...wl.productIds] : [];
  },

  async saveWishlist(userId, productIds) {
    const uniqueIds = [...new Set(productIds.map(String))];
    if (activeMode === 'mongodb') {
      await Wishlist.findOneAndUpdate(
        { userId },
        { $set: { productIds: uniqueIds, updatedAt: new Date() } },
        { upsert: true, new: true }
      );
      return uniqueIds;
    }
    const uid = String(userId);
    const existing = localStore.wishlists.find((w) => w.userId === uid);
    if (existing) {
      existing.productIds = uniqueIds;
      existing.updatedAt = new Date().toISOString();
    } else {
      localStore.wishlists.push({ _id: newId(), userId: uid, productIds: uniqueIds, updatedAt: new Date().toISOString() });
    }
    localStore.saveToDisk();
    return uniqueIds;
  },

  // Orders
  async createOrder(orderData) {
    if (activeMode === 'mongodb') {
      const created = await Order.create(orderData);
      return created.toObject();
    }
    const memDoc = { _id: newId(), ...orderData, createdAt: new Date().toISOString() };
    localStore.orders.unshift(memDoc);
    localStore.saveToDisk();
    return clone(memDoc);
  },

  async listOrdersByUser(userId) {
    if (activeMode === 'mongodb') {
      return Order.find({ userId }).sort({ createdAt: -1 }).lean();
    }
    return localStore.orders.filter((o) => String(o.userId) === String(userId)).map(clone);
  },

  async listAllOrders() {
    if (activeMode === 'mongodb') {
      return Order.find({}).sort({ createdAt: -1 }).lean();
    }
    return localStore.orders.map(clone);
  },

  async findOrderById(id) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return Order.findById(id).lean();
    }
    const found = localStore.orders.find((o) => o._id === String(id));
    return found ? clone(found) : null;
  },

  async updateOrderStatus(id, status) {
    if (activeMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return Order.findByIdAndUpdate(id, { $set: { status } }, { new: true, runValidators: true }).lean();
    }
    const order = localStore.orders.find((o) => o._id === String(id));
    if (!order) return null;
    order.status = status;
    localStore.saveToDisk();
    return clone(order);
  },

  // Security Audit Logs
  async addSecurityLog(entry) {
    const logEntry = {
      eventType: entry.eventType,
      severity: entry.severity || 'INFO',
      userId: entry.userId ? String(entry.userId) : null,
      ip: entry.ip || 'unknown',
      method: entry.method || '',
      path: entry.path || '',
      details: entry.details || '',
      createdAt: new Date().toISOString()
    };
    if (activeMode === 'mongodb') {
      await SecurityLog.create(logEntry);
      return;
    }
    localStore.logs.unshift({ _id: newId(), ...logEntry });
    if (localStore.logs.length > 500) {
      localStore.logs.length = 500;
    }
    localStore.saveToDisk();
  },

  async listSecurityLogs(limit = 50, severity = '') {
    if (activeMode === 'mongodb') {
      const filter = severity && ['INFO', 'WARN', 'HIGH'].includes(severity) ? { severity } : {};
      return SecurityLog.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    }
    const filtered = severity && ['INFO', 'WARN', 'HIGH'].includes(severity)
      ? localStore.logs.filter((l) => l.severity === severity)
      : localStore.logs;
    return filtered.slice(0, limit).map(clone);
  },

  async getOverviewMetrics() {
    const products = await this.listProducts({});
    const orders = await this.listAllOrders();
    const logs = await this.listSecurityLogs(500);

    const lowStockProducts = products.filter((p) => p.stock <= 5).length;
    const totalRevenue = Math.round(
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0) * 100
    ) / 100;

    const severityCounts = { INFO: 0, WARN: 0, HIGH: 0 };
    const eventCounts = {};
    for (const log of logs) {
      if (severityCounts[log.severity] !== undefined) {
        severityCounts[log.severity] += 1;
      }
      eventCounts[log.eventType] = (eventCounts[log.eventType] || 0) + 1;
    }

    return {
      totalProducts: products.length,
      lowStockProducts,
      totalOrders: orders.length,
      totalRevenue,
      totalSecurityEvents: logs.length,
      severityCounts,
      eventCounts
    };
  }
};

module.exports = {
  initDatabase,
  resetDatabase,
  getDbMode,
  repository
};
