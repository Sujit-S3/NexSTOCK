const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/apiResponse');
const transactionService = require('../services/transactionService');

const listTransactions = asyncHandler(async (req, res) => {
  const { items, pagination } = await transactionService.listTransactions(req.query);
  return sendPaginated(res, { data: items, pagination });
});

const getTransaction = asyncHandler(async (req, res) => {
  const transaction = await transactionService.getTransactionById(req.params.id);
  return sendSuccess(res, {
    message: 'Transaction retrieved successfully',
    data: transaction,
  });
});

const stockIn = asyncHandler(async (req, res) => {
  const idempotencyKey = req.idempotencyContext?.key || req.body.idempotencyKey || null;
  const result = await transactionService.executeStockMovement({
    type: 'STOCK_IN',
    productId: req.body.product,
    quantity: req.body.quantity,
    unitCost: req.body.unitCost,
    reason: req.body.reason,
    notes: req.body.notes,
    idempotencyKey,
  });

  const statusCode = result.replayed ? 200 : 201;
  const payload = {
    success: true,
    message: result.replayed
      ? 'Duplicate request detected; returning recorded Stock In transaction'
      : 'Stock In transaction recorded successfully',
    data: result.transaction,
  };

  if (req.idempotencyContext && !result.replayed) {
    await req.idempotencyContext.save(statusCode, payload);
  }
  if (result.replayed) {
    res.setHeader('X-Idempotent-Replay', 'true');
  }

  return res.status(statusCode).json(payload);
});

const stockOut = asyncHandler(async (req, res) => {
  const idempotencyKey = req.idempotencyContext?.key || req.body.idempotencyKey || null;
  const result = await transactionService.executeStockMovement({
    type: 'STOCK_OUT',
    productId: req.body.product,
    quantity: req.body.quantity,
    reason: req.body.reason,
    notes: req.body.notes,
    idempotencyKey,
  });

  const statusCode = result.replayed ? 200 : 201;
  const payload = {
    success: true,
    message: result.replayed
      ? 'Duplicate request detected; returning recorded Stock Out transaction'
      : 'Stock Out transaction recorded successfully',
    data: result.transaction,
  };

  if (req.idempotencyContext && !result.replayed) {
    await req.idempotencyContext.save(statusCode, payload);
  }
  if (result.replayed) {
    res.setHeader('X-Idempotent-Replay', 'true');
  }

  return res.status(statusCode).json(payload);
});

module.exports = {
  listTransactions,
  getTransaction,
  stockIn,
  stockOut,
};
