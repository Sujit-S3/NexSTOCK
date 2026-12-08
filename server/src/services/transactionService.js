const crypto = require('crypto');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const ApiError = require('../utils/ApiError');
const { isTransactionSupported } = require('../config/db');
const env = require('../config/env');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function generateTransactionReference() {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TXN-${stamp}-${rand}`;
}

async function diagnoseFailedStockUpdate(productId, requestedQuantity, type) {
  const product = await Product.findById(productId).lean();
  if (!product) {
    throw ApiError.notFound('Product not found');
  }
  if (product.status === 'archived') {
    throw ApiError.conflict('Cannot perform stock movements on an archived product', [
      { field: 'product', message: 'Product is archived' },
    ]);
  }
  if (type === 'STOCK_OUT' && product.quantity < requestedQuantity) {
    throw ApiError.badRequest(
      `Insufficient stock for ${product.name} (${product.sku}). Available: ${product.quantity}, Requested: ${requestedQuantity}.`,
      [
        {
          field: 'quantity',
          message: `Requested quantity (${requestedQuantity}) exceeds available stock (${product.quantity})`,
        },
      ]
    );
  }
  throw ApiError.conflict('Stock update could not be completed due to a concurrent update');
}

async function runAtomicMovementStep({
  type,
  productId,
  quantity,
  unitCost,
  reason,
  notes,
  idempotencyKey,
  session = null,
  simulateFailureHook = null,
}) {
  const filter =
    type === 'STOCK_IN'
      ? { _id: productId, status: 'active' }
      : { _id: productId, status: 'active', quantity: { $gte: quantity } };

  const delta = type === 'STOCK_IN' ? quantity : -quantity;
  const options = session ? { new: false, session } : { new: false };

  const previousProduct = await Product.findOneAndUpdate(filter, { $inc: { quantity: delta } }, options);

  if (!previousProduct) {
    await diagnoseFailedStockUpdate(productId, quantity, type);
  }

  const previousStock = previousProduct.quantity;
  const updatedStock = previousStock + delta;

  if (typeof simulateFailureHook === 'function') {
    await simulateFailureHook();
  }

  const txPayload = {
    reference: generateTransactionReference(),
    product: productId,
    type,
    quantity,
    previousStock,
    updatedStock,
    unitCost:
      type === 'STOCK_IN'
        ? unitCost !== undefined && unitCost !== null
          ? Number(unitCost)
          : previousProduct.purchasePrice
        : null,
    reason,
    notes: notes || '',
    idempotencyKey: idempotencyKey || null,
    transactionDate: new Date(),
  };

  const createdDocs = session
    ? await InventoryTransaction.create([txPayload], { session })
    : [await InventoryTransaction.create(txPayload)];

  return {
    transaction: createdDocs[0],
    previousStock,
    updatedStock,
  };
}

/**
 * Execute an atomic stock movement (STOCK_IN or STOCK_OUT).
 * Uses MongoDB multi-document ACID transactions when running on a replica set / mongos,
 * and falls back to atomic conditional update + compensating rollback on standalone instances
 * unless MONGODB_REQUIRE_TRANSACTIONS=true.
 */
async function executeStockMovement({
  type,
  productId,
  quantity,
  unitCost = null,
  reason,
  notes = '',
  idempotencyKey = null,
  simulateFailureHook = null,
}) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw ApiError.unprocessable('Quantity must be a positive integer', [
      { field: 'quantity', message: 'Quantity must be at least 1' },
    ]);
  }

  if (idempotencyKey) {
    const existingTx = await InventoryTransaction.findOne({ idempotencyKey })
      .populate({
        path: 'product',
        select: 'name sku quantity reorderLevel unit purchasePrice sellingPrice status',
      })
      .lean();
    if (existingTx) {
      return {
        transaction: existingTx,
        replayed: true,
      };
    }
  }

  let result;

  if (isTransactionSupported()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        result = await runAtomicMovementStep({
          type,
          productId,
          quantity: qty,
          unitCost,
          reason,
          notes,
          idempotencyKey,
          session,
          simulateFailureHook,
        });
      });
    } finally {
      await session.endSession();
    }
  } else {
    if (env.requireTransactions) {
      throw ApiError.serviceUnavailable(
        'MongoDB replica set configuration is required for stock transactions'
      );
    }

    const delta = type === 'STOCK_IN' ? qty : -qty;
    let stockUpdated = false;
    try {
      const filter =
        type === 'STOCK_IN'
          ? { _id: productId, status: 'active' }
          : { _id: productId, status: 'active', quantity: { $gte: qty } };

      const previousProduct = await Product.findOneAndUpdate(
        filter,
        { $inc: { quantity: delta } },
        { new: false }
      );
      if (!previousProduct) {
        await diagnoseFailedStockUpdate(productId, qty, type);
      }
      stockUpdated = true;

      if (typeof simulateFailureHook === 'function') {
        await simulateFailureHook();
      }

      const previousStock = previousProduct.quantity;
      const updatedStock = previousStock + delta;

      const transaction = await InventoryTransaction.create({
        reference: generateTransactionReference(),
        product: productId,
        type,
        quantity: qty,
        previousStock,
        updatedStock,
        unitCost:
          type === 'STOCK_IN'
            ? unitCost !== undefined && unitCost !== null
              ? Number(unitCost)
              : previousProduct.purchasePrice
            : null,
        reason,
        notes: notes || '',
        idempotencyKey: idempotencyKey || null,
        transactionDate: new Date(),
      });

      result = { transaction, previousStock, updatedStock };
    } catch (err) {
      if (stockUpdated) {
        await Product.updateOne({ _id: productId }, { $inc: { quantity: -delta } }).catch(() => {});
      }
      throw err;
    }
  }

  const populatedTransaction = await InventoryTransaction.findById(result.transaction._id).populate({
    path: 'product',
    select: 'name sku quantity reorderLevel unit purchasePrice sellingPrice status category supplier',
    populate: [
      { path: 'category', select: 'name color icon' },
      { path: 'supplier', select: 'name companyName' },
    ],
  });

  return {
    transaction: populatedTransaction,
    replayed: false,
  };
}

async function listTransactions(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 15));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.type) {
    filter.type = query.type;
  }
  if (query.product) {
    filter.product = new mongoose.Types.ObjectId(query.product);
  }
  if (query.startDate || query.endDate) {
    filter.transactionDate = {};
    if (query.startDate) {
      filter.transactionDate.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      if (!query.endDate.includes('T')) {
        end.setUTCHours(23, 59, 59, 999);
      }
      filter.transactionDate.$lte = end;
    }
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    const matchingProducts = await Product.find({
      $or: [{ name: regex }, { sku: regex }],
    })
      .select('_id')
      .lean();
    const productIds = matchingProducts.map((p) => p._id);

    filter.$or = [{ reference: regex }, { reason: regex }, { notes: regex }];
    if (productIds.length > 0) {
      filter.$or.push({ product: { $in: productIds } });
    }
  }

  const sortField = ['transactionDate', 'quantity', 'type', 'reference'].includes(query.sortBy)
    ? query.sortBy
    : 'transactionDate';
  const sortOrder = query.order === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .populate({
        path: 'product',
        select: 'name sku unit quantity reorderLevel status category',
        populate: { path: 'category', select: 'name color' },
      })
      .sort({ [sortField]: sortOrder, _id: -1 })
      .skip(skip)
      .limit(limit),
    InventoryTransaction.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getTransactionById(id) {
  const transaction = await InventoryTransaction.findById(id).populate({
    path: 'product',
    select: 'name sku unit quantity reorderLevel purchasePrice sellingPrice status category supplier',
    populate: [
      { path: 'category', select: 'name color icon' },
      { path: 'supplier', select: 'name companyName email' },
    ],
  });

  if (!transaction) {
    throw ApiError.notFound('Inventory transaction not found');
  }

  return transaction;
}

module.exports = {
  executeStockMovement,
  listTransactions,
  getTransactionById,
};
