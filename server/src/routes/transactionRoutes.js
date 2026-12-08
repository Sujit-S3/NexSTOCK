const express = require('express');
const transactionController = require('../controllers/transactionController');
const validateRequest = require('../middleware/validate');
const { writeLimiter } = require('../middleware/rateLimiter');
const { handleIdempotency } = require('../middleware/idempotency');
const { validateObjectIdParam } = require('../validators/commonValidators');
const {
  stockInRules,
  stockOutRules,
  listTransactionQueryRules,
} = require('../validators/transactionValidator');

const router = express.Router();

// Static movement routes registered before dynamic :id
router.post(
  '/stock-in',
  writeLimiter,
  stockInRules,
  validateRequest,
  handleIdempotency,
  transactionController.stockIn
);
router.post(
  '/stock-out',
  writeLimiter,
  stockOutRules,
  validateRequest,
  handleIdempotency,
  transactionController.stockOut
);

router.get('/', listTransactionQueryRules, validateRequest, transactionController.listTransactions);
router.get(
  '/:id',
  validateObjectIdParam('id'),
  validateRequest,
  transactionController.getTransaction
);

module.exports = router;
