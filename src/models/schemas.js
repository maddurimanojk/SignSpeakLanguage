const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  price: { type: Number, required: true, min: 0.01 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  imageUrl: { type: String, default: '/assets/placeholder.svg' },
  createdAt: { type: Date, default: Date.now }
});

const cartSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  items: [
    {
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
      quantity: { type: Number, required: true, min: 1, max: 50 }
    }
  ],
  updatedAt: { type: Date, default: Date.now }
});

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [
    {
      productId: { type: String, required: true },
      name: { type: String, required: true },
      unitPrice: { type: Number, required: true },
      quantity: { type: Number, required: true }
    }
  ],
  totalAmount: { type: Number, required: true, min: 0 },
  shippingAddress: {
    fullName: { type: String, required: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    postalCode: { type: String, required: true }
  },
  payment: {
    method: { type: String, required: true },
    maskedCard: { type: String, required: true },
    transactionRef: { type: String, required: true },
    simulatedStatus: { type: String, default: 'SIMULATED_SUCCESS' }
  },
  status: {
    type: String,
    enum: ['Pending', 'Paid (Simulated)', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
    default: 'Paid (Simulated)'
  },
  createdAt: { type: Date, default: Date.now }
});

const securityLogSchema = new mongoose.Schema({
  eventType: { type: String, required: true },
  severity: { type: String, enum: ['INFO', 'WARN', 'HIGH'], default: 'INFO' },
  userId: { type: String, default: null },
  ip: { type: String, default: 'unknown' },
  method: { type: String, default: '' },
  path: { type: String, default: '' },
  details: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

const wishlistSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  updatedAt: { type: Date, default: Date.now }
});

module.exports = {
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Product: mongoose.models.Product || mongoose.model('Product', productSchema),
  Cart: mongoose.models.Cart || mongoose.model('Cart', cartSchema),
  Order: mongoose.models.Order || mongoose.model('Order', orderSchema),
  SecurityLog: mongoose.models.SecurityLog || mongoose.model('SecurityLog', securityLogSchema),
  Wishlist: mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema)
};
