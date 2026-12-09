const express = require('express');
const crypto = require('crypto');
const { repository } = require('../db/repository');
const { requireAuth, verifyCsrf } = require('../middleware/security');
const { validateShippingAddress, validateSimulatedPayment } = require('../utils/validators');

const router = express.Router();

router.post('/', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const { shippingAddress, payment } = req.body || {};

    const validAddress = validateShippingAddress(shippingAddress);
    if (!validAddress) {
      return res.status(400).json({ error: 'Valid shipping address (fullName, street, city, postalCode) is required.' });
    }

    const validPayment = validateSimulatedPayment(payment);
    if (!validPayment) {
      return res.status(400).json({ error: 'Valid simulated payment details are required.' });
    }

    const cart = await repository.getCart(req.user.id);
    if (!cart.items || cart.items.length === 0) {
      return res.status(400).json({ error: 'Your shopping cart is empty.' });
    }

    // Recompute prices and validate stock strictly from database records (prevents price tampering)
    const orderItems = [];
    let totalAmount = 0;

    for (const item of cart.items) {
      const product = await repository.findProductById(item.productId);
      if (!product) {
        return res.status(400).json({ error: 'One or more products in your cart are no longer available.' });
      }
      if (product.stock < item.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${product.name}.` });
      }
      const lineTotal = Math.round(product.price * item.quantity * 100) / 100;
      totalAmount += lineTotal;
      orderItems.push({
        productId: String(product._id),
        name: product.name,
        unitPrice: product.price,
        quantity: item.quantity
      });
    }

    // Decrement stock
    for (const item of orderItems) {
      const ok = await repository.decrementStock(item.productId, item.quantity);
      if (!ok) {
        return res.status(409).json({ error: `Stock conflict while reserving ${item.name}.` });
      }
    }

    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const transactionRef = `SIM-TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const order = await repository.createOrder({
      orderNumber,
      userId: req.user.id,
      items: orderItems,
      totalAmount: Math.round(totalAmount * 100) / 100,
      shippingAddress: validAddress,
      payment: {
        method: validPayment.method,
        maskedCard: validPayment.maskedCard,
        transactionRef,
        simulatedStatus: 'SIMULATED_SUCCESS'
      },
      status: 'Paid (Simulated)'
    });

    await repository.saveCart(req.user.id, []);

    await repository.addSecurityLog({
      eventType: 'ORDER_CREATED',
      severity: 'INFO',
      userId: req.user.id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: `Order ${orderNumber} placed (simulated payment ${transactionRef})`
    });

    return res.status(201).json({ order });
  } catch (err) {
    return next(err);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const orders = await repository.listOrdersByUser(req.user.id);
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const order = await repository.findOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Object-level authorization check to prevent IDOR (Broken Access Control)
    if (String(order.userId) !== req.user.id && req.user.role !== 'admin') {
      await repository.addSecurityLog({
        eventType: 'IDOR_ATTEMPT_BLOCKED',
        severity: 'HIGH',
        userId: req.user.id,
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        details: `User ${req.user.id} attempted to access order ${req.params.id}`
      });
      return res.status(403).json({ error: 'Forbidden: you do not have access to this order.' });
    }

    return res.json({ order });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
