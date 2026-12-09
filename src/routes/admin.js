const express = require('express');
const { repository } = require('../db/repository');
const { requireAuth, requireRole, verifyCsrf } = require('../middleware/security');

const router = express.Router();

const ALLOWED_ORDER_STATUSES = [
  'Pending',
  'Paid (Simulated)',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled'
];

router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req, res, next) => {
  try {
    const overview = await repository.getOverviewMetrics();
    return res.json({ overview });
  } catch (err) {
    return next(err);
  }
});

router.get('/orders', async (_req, res, next) => {
  try {
    const orders = await repository.listAllOrders();
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.patch('/orders/:id/status', verifyCsrf, async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status value.' });
    }
    const updated = await repository.updateOrderStatus(req.params.id, status);
    if (!updated) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    await repository.addSecurityLog({
      eventType: 'ADMIN_ORDER_STATUS_UPDATED',
      severity: 'INFO',
      userId: req.user.id,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      details: `Order ${updated.orderNumber} status updated to ${status}`
    });

    return res.json({ order: updated });
  } catch (err) {
    return next(err);
  }
});

router.get('/security-logs', async (req, res, next) => {
  try {
    const severity = typeof req.cleanQuery.severity === 'string'
      ? req.cleanQuery.severity.toUpperCase()
      : '';
    const logs = await repository.listSecurityLogs(100, severity);
    return res.json({ logs });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
