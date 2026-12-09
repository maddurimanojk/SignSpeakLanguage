const express = require('express');
const { repository } = require('../db/repository');
const { requireAuth, requireRole, verifyCsrf } = require('../middleware/security');
const {
  validateName,
  validateSafeText,
  validatePrice,
  validatePositiveInt,
  validateSearchQuery
} = require('../utils/validators');

const router = express.Router();

function sanitizeImageUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return '/assets/placeholder.svg';
  const trimmed = url.trim();
  if (/^\/assets\/[a-zA-Z0-9._-]+\.(svg|png|jpg|jpeg|webp)$/i.test(trimmed)) {
    return trimmed;
  }
  return '/assets/placeholder.svg';
}

router.get('/', async (req, res, next) => {
  try {
    const q = validateSearchQuery(req.cleanQuery.q || '');
    const category = typeof req.cleanQuery.category === 'string'
      ? req.cleanQuery.category.trim().slice(0, 60)
      : '';
    const allowedSorts = ['newest', 'price_asc', 'price_desc', 'name_asc'];
    const sort = allowedSorts.includes(req.cleanQuery.sort) ? req.cleanQuery.sort : 'newest';
    const products = await repository.listProducts({ q, category, sort });
    return res.json({ products });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await repository.findProductById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    return res.json({ product });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, verifyCsrf, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, description, category, price, stock, imageUrl } = req.body || {};

    const validName = validateName(name, 2, 120);
    const validDescription = validateSafeText(description, 500);
    const validCategory = validateName(category, 2, 60);
    const validPrice = validatePrice(price);
    const validStock = validatePositiveInt(stock, 0, 10000);

    if (!validName || !validDescription || !validCategory || validPrice === null || validStock === null) {
      return res.status(400).json({ error: 'Invalid product fields provided.' });
    }

    const created = await repository.createProduct({
      name: validName,
      description: validDescription,
      category: validCategory,
      price: validPrice,
      stock: validStock,
      imageUrl: sanitizeImageUrl(imageUrl)
    });

    await repository.addSecurityLog({
      eventType: 'ADMIN_PRODUCT_CREATED',
      severity: 'INFO',
      userId: req.user.id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: `Created product ${created.name}`
    });

    return res.status(201).json({ product: created });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', requireAuth, verifyCsrf, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, description, category, price, stock, imageUrl } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      const v = validateName(name, 2, 120);
      if (!v) return res.status(400).json({ error: 'Invalid product name.' });
      updates.name = v;
    }
    if (description !== undefined) {
      const v = validateSafeText(description, 500);
      if (!v) return res.status(400).json({ error: 'Invalid product description.' });
      updates.description = v;
    }
    if (category !== undefined) {
      const v = validateName(category, 2, 60);
      if (!v) return res.status(400).json({ error: 'Invalid product category.' });
      updates.category = v;
    }
    if (price !== undefined) {
      const v = validatePrice(price);
      if (v === null) return res.status(400).json({ error: 'Invalid product price.' });
      updates.price = v;
    }
    if (stock !== undefined) {
      const v = validatePositiveInt(stock, 0, 10000);
      if (v === null) return res.status(400).json({ error: 'Invalid stock value.' });
      updates.stock = v;
    }
    if (imageUrl !== undefined) {
      updates.imageUrl = sanitizeImageUrl(imageUrl);
    }

    const updated = await repository.updateProduct(req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    return res.json({ product: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, verifyCsrf, requireRole('admin'), async (req, res, next) => {
  try {
    const deleted = await repository.deleteProduct(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    await repository.addSecurityLog({
      eventType: 'ADMIN_PRODUCT_DELETED',
      severity: 'INFO',
      userId: req.user.id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: `Deleted product ${req.params.id}`
    });
    return res.json({ message: 'Product deleted.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
