const express = require('express');
const reportController = require('../controllers/reportController');
const validateRequest = require('../middleware/validate');
const { reportQueryRules } = require('../validators/reportValidator');

const router = express.Router();

router.get('/inventory', reportQueryRules, validateRequest, reportController.getInventoryReport);
router.get('/low-stock', reportQueryRules, validateRequest, reportController.getLowStockReport);
router.get(
  '/transactions',
  reportQueryRules,
  validateRequest,
  reportController.getTransactionsReport
);
router.get('/export', reportQueryRules, validateRequest, reportController.exportReport);

module.exports = router;
