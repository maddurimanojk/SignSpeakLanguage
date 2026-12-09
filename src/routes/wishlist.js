const express = require('express');
const { repository } = require('../db/repository');
const { requireAuth, verifyCsrf } = require('../middleware/security');

const router = express.Router();

async function hydrateWishlist(userId) {
  const ids = await repository.getWishlist(userId);
  const items = [];
  for (const id of ids) {
    const product = await repository.findProductById(id);
    if (product) items.push(product);
  }
  return items;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const items = await hydrateWishlist(req.user.id);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.post('/:productId', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const product = await repository.findProductById(req.params.productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const existing = await repository.getWishlist(req.user.id);
    await repository.saveWishlist(req.user.id, [...existing, String(product._id)]);
    const items = await hydrateWishlist(req.user.id);
    return res.status(201).json({ items });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:productId', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const existing = await repository.getWishlist(req.user.id);
    const updated = existing.filter((id) => String(id) !== String(req.params.productId));
    await repository.saveWishlist(req.user.id, updated);
    const items = await hydrateWishlist(req.user.id);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
