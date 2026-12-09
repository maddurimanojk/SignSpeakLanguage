const express = require('express');
const { repository } = require('../db/repository');
const { requireAuth, verifyCsrf } = require('../middleware/security');
const { validatePositiveInt } = require('../utils/validators');

const router = express.Router();

async function hydrateCart(userId) {
  const cart = await repository.getCart(userId);
  const detailedItems = [];
  let subtotal = 0;

  for (const item of cart.items || []) {
    const product = await repository.findProductById(item.productId);
    if (!product) continue;
    const lineTotal = Math.round(product.price * item.quantity * 100) / 100;
    subtotal += lineTotal;
    detailedItems.push({
      productId: String(product._id),
      name: product.name,
      category: product.category,
      unitPrice: product.price,
      quantity: item.quantity,
      stock: product.stock,
      imageUrl: product.imageUrl,
      lineTotal
    });
  }

  return {
    items: detailedItems,
    subtotal: Math.round(subtotal * 100) / 100
  };
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const cart = await hydrateCart(req.user.id);
    return res.json({ cart });
  } catch (err) {
    return next(err);
  }
});

router.post('/items', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body || {};
    if (typeof productId !== 'string' || !productId.trim()) {
      return res.status(400).json({ error: 'Valid productId is required.' });
    }
    const validQty = validatePositiveInt(quantity, 1, 50);
    if (validQty === null) {
      return res.status(400).json({ error: 'Quantity must be an integer between 1 and 50.' });
    }

    const product = await repository.findProductById(productId.trim());
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const cart = await repository.getCart(req.user.id);
    const items = [...(cart.items || [])];
    const existing = items.find((i) => String(i.productId) === String(product._id));
    const newQty = (existing ? existing.quantity : 0) + validQty;

    if (newQty > 50 || newQty > product.stock) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock or limit (50).' });
    }

    if (existing) {
      existing.quantity = newQty;
    } else {
      items.push({ productId: String(product._id), quantity: validQty });
    }

    await repository.saveCart(req.user.id, items);
    const hydrated = await hydrateCart(req.user.id);
    return res.status(201).json({ cart: hydrated });
  } catch (err) {
    return next(err);
  }
});

router.put('/items/:productId', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const { quantity } = req.body || {};
    const validQty = validatePositiveInt(quantity, 1, 50);
    if (validQty === null) {
      return res.status(400).json({ error: 'Quantity must be an integer between 1 and 50.' });
    }

    const product = await repository.findProductById(req.params.productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (validQty > product.stock) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock.' });
    }

    const cart = await repository.getCart(req.user.id);
    const items = [...(cart.items || [])];
    const existing = items.find((i) => String(i.productId) === String(product._id));
    if (!existing) {
      return res.status(404).json({ error: 'Item not found in cart.' });
    }

    existing.quantity = validQty;
    await repository.saveCart(req.user.id, items);
    const hydrated = await hydrateCart(req.user.id);
    return res.json({ cart: hydrated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/items/:productId', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const cart = await repository.getCart(req.user.id);
    const items = (cart.items || []).filter((i) => String(i.productId) !== String(req.params.productId));
    await repository.saveCart(req.user.id, items);
    const hydrated = await hydrateCart(req.user.id);
    return res.json({ cart: hydrated });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
