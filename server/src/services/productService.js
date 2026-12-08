const mongoose = require('mongoose');
const crypto = require('crypto');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const InventoryTransaction = require('../models/InventoryTransaction');
const ApiError = require('../utils/ApiError');
const { connectDB, isTransactionSupported } = require('../config/db');
const env = require('../config/env');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const SORT_FIELD_MAP = {
  name: 'name',
  sku: 'sku',
  purchasePrice: 'purchasePrice',
  sellingPrice: 'sellingPrice',
  price: 'sellingPrice',
  quantity: 'quantity',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
};

async function verifyCategoryAndSupplier(categoryId, supplierId) {
  const [category, supplier] = await Promise.all([
    categoryId ? Category.findById(categoryId).lean() : Promise.resolve(true),
    supplierId ? Supplier.findById(supplierId).lean() : Promise.resolve(true),
  ]);

  const errors = [];
  if (categoryId && !category) {
    errors.push({ field: 'category', message: 'Referenced category does not exist' });
  }
  if (supplierId && !supplier) {
    errors.push({ field: 'supplier', message: 'Referenced supplier does not exist' });
  }
  if (errors.length > 0) {
    throw ApiError.unprocessable('Invalid category or supplier reference', errors);
  }
}

async function listProducts(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const filter = {};

  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  } else if (!query.status) {
    filter.status = 'active';
  }

  if (query.category) {
    filter.category = new mongoose.Types.ObjectId(query.category);
  }

  if (query.supplier) {
    filter.supplier = new mongoose.Types.ObjectId(query.supplier);
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { description: regex }];
  }

  if (query.stockStatus === 'out-of-stock') {
    filter.quantity = 0;
  } else if (query.stockStatus === 'low-stock') {
    filter.$expr = {
      $and: [{ $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$reorderLevel'] }],
    };
  } else if (query.stockStatus === 'in-stock') {
    filter.$expr = { $gt: ['$quantity', '$reorderLevel'] };
  }

  const sortField = SORT_FIELD_MAP[query.sortBy] || 'createdAt';
  const sortOrder = query.order === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug icon color')
      .populate('supplier', 'name companyName email status')
      .sort({ [sortField]: sortOrder, _id: 1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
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

async function getLowStockProducts(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {
    status: 'active',
    $expr: { $lte: ['$quantity', '$reorderLevel'] },
  };

  if (query.includeOutOfStock === 'false') {
    filter.$expr = {
      $and: [{ $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$reorderLevel'] }],
    };
  }

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug icon color')
      .populate('supplier', 'name companyName email')
      .sort({ quantity: 1, name: 1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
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

async function getProductById(id) {
  const product = await Product.findById(id)
    .populate('category', 'name slug icon color description')
    .populate('supplier', 'name companyName contactPerson email mobile city country status');

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const [recentTransactions, transactionCount] = await Promise.all([
    InventoryTransaction.find({ product: id }).sort({ transactionDate: -1 }).limit(10).lean(),
    InventoryTransaction.countDocuments({ product: id }),
  ]);

  return {
    product,
    recentTransactions,
    transactionCount,
  };
}

function generateOpeningReference() {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TXN-${stamp}-${rand}`;
}

async function createProduct(payload) {
  await verifyCategoryAndSupplier(payload.category, payload.supplier);

  const productData = {
    name: payload.name,
    sku: String(payload.sku).toUpperCase().trim(),
    description: payload.description || '',
    category: payload.category,
    supplier: payload.supplier,
    purchasePrice: Number(payload.purchasePrice),
    sellingPrice: Number(payload.sellingPrice),
    quantity: payload.quantity !== undefined ? Number(payload.quantity) : 0,
    reorderLevel: payload.reorderLevel !== undefined ? Number(payload.reorderLevel) : 10,
    unit: payload.unit || 'pcs',
    imageUrl: payload.imageUrl || '',
    status: payload.status || 'active',
  };

  let createdProduct;

  if (isTransactionSupported()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const [doc] = await Product.create([productData], { session });
        createdProduct = doc;

        if (doc.quantity > 0) {
          await InventoryTransaction.create(
            [
              {
                reference: generateOpeningReference(),
                product: doc._id,
                type: 'STOCK_IN',
                quantity: doc.quantity,
                previousStock: 0,
                updatedStock: doc.quantity,
                unitCost: doc.purchasePrice,
                reason: 'Initial stock balance',
                notes: 'Opening inventory created during product registration',
              },
            ],
            { session }
          );
        }
      });
    } finally {
      await session.endSession();
    }
  } else {
    if (env.requireTransactions) {
      throw ApiError.serviceUnavailable(
        'MongoDB replica set is required for transactional product creation'
      );
    }
    createdProduct = await Product.create(productData);
    if (createdProduct.quantity > 0) {
      try {
        await InventoryTransaction.create({
          reference: generateOpeningReference(),
          product: createdProduct._id,
          type: 'STOCK_IN',
          quantity: createdProduct.quantity,
          previousStock: 0,
          updatedStock: createdProduct.quantity,
          unitCost: createdProduct.purchasePrice,
          reason: 'Initial stock balance',
          notes: 'Opening inventory created during product registration',
        });
      } catch (err) {
        await Product.deleteOne({ _id: createdProduct._id });
        throw err;
      }
    }
  }

  return Product.findById(createdProduct._id)
    .populate('category', 'name slug icon color')
    .populate('supplier', 'name companyName email status');
}

async function updateProduct(id, payload) {
  const existing = await Product.findById(id);
  if (!existing) {
    throw ApiError.notFound('Product not found');
  }

  if (payload.quantity !== undefined && Number(payload.quantity) !== existing.quantity) {
    throw ApiError.unprocessable(
      'Direct stock quantity changes are blocked. Use Stock In or Stock Out transactions to maintain audit integrity.',
      [{ field: 'quantity', message: 'Use Stock In or Stock Out endpoints to modify stock' }]
    );
  }

  await verifyCategoryAndSupplier(payload.category, payload.supplier);

  const allowedFields = [
    'name',
    'sku',
    'description',
    'category',
    'supplier',
    'purchasePrice',
    'sellingPrice',
    'reorderLevel',
    'unit',
    'imageUrl',
    'status',
  ];

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      existing[field] =
        field === 'sku' ? String(payload[field]).toUpperCase().trim() : payload[field];
    }
  }

  await existing.save();

  return Product.findById(existing._id)
    .populate('category', 'name slug icon color')
    .populate('supplier', 'name companyName email status');
}

async function deleteProduct(id, { mode } = {}) {
  const existing = await Product.findById(id);
  if (!existing) {
    throw ApiError.notFound('Product not found');
  }

  const transactionCount = await InventoryTransaction.countDocuments({ product: id });

  if (transactionCount > 0) {
    if (mode === 'hard') {
      throw ApiError.conflict(
        'Cannot permanently delete a product with transaction history. Archive it instead to preserve audit records.',
        [{ field: 'product', message: `${transactionCount} audit transactions exist` }]
      );
    }

    existing.status = 'archived';
    await existing.save();
    return {
      product: existing,
      archived: true,
      deleted: false,
      transactionCount,
    };
  }

  if (mode === 'archive') {
    existing.status = 'archived';
    await existing.save();
    return {
      product: existing,
      archived: true,
      deleted: false,
      transactionCount: 0,
    };
  }

  await Product.deleteOne({ _id: id });
  return {
    product: existing,
    archived: false,
    deleted: true,
    transactionCount: 0,
  };
}

module.exports = {
  listProducts,
  getLowStockProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  connectDB,
};
