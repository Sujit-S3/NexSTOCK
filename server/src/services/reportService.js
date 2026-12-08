const mongoose = require('mongoose');
const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const { computeStockStatus } = require('../utils/stockStatus');
const { buildCsv } = require('../utils/csvSanitizer');

async function buildProductFilter(query = {}) {
  const filter = { status: 'active' };
  if (query.category) {
    filter.category = new mongoose.Types.ObjectId(query.category);
  }
  if (query.supplier) {
    filter.supplier = new mongoose.Types.ObjectId(query.supplier);
  }
  return filter;
}

async function getInventoryReport(query = {}) {
  const filter = await buildProductFilter(query);
  const products = await Product.find(filter)
    .populate('category', 'name')
    .populate('supplier', 'name companyName')
    .sort({ name: 1 })
    .lean();

  const rows = products.map((p) => {
    const purchaseValue = Number((p.quantity * p.purchasePrice).toFixed(2));
    const sellingValue = Number((p.quantity * p.sellingPrice).toFixed(2));
    return {
      _id: p._id,
      sku: p.sku,
      name: p.name,
      category: p.category?.name || 'Uncategorized',
      supplier: p.supplier?.companyName || p.supplier?.name || 'Unknown',
      quantity: p.quantity,
      reorderLevel: p.reorderLevel,
      unit: p.unit,
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      purchaseValue,
      sellingValue,
      stockStatus: computeStockStatus(p.quantity, p.reorderLevel),
    };
  });

  const summary = rows.reduce(
    (acc, r) => {
      acc.totalProducts += 1;
      acc.totalUnits += r.quantity;
      acc.totalPurchaseValue += r.purchaseValue;
      acc.totalSellingValue += r.sellingValue;
      if (r.stockStatus === 'low-stock') acc.lowStockCount += 1;
      if (r.stockStatus === 'out-of-stock') acc.outOfStockCount += 1;
      return acc;
    },
    {
      totalProducts: 0,
      totalUnits: 0,
      totalPurchaseValue: 0,
      totalSellingValue: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    }
  );

  summary.totalPurchaseValue = Number(summary.totalPurchaseValue.toFixed(2));
  summary.totalSellingValue = Number(summary.totalSellingValue.toFixed(2));
  summary.estimatedProfit = Number((summary.totalSellingValue - summary.totalPurchaseValue).toFixed(2));

  return { rows, summary };
}

async function getLowStockReport(query = {}) {
  const filter = await buildProductFilter(query);
  if (query.onlyOutOfStock === 'true') {
    filter.quantity = 0;
  } else {
    filter.$expr = { $lte: ['$quantity', '$reorderLevel'] };
  }

  const products = await Product.find(filter)
    .populate('category', 'name')
    .populate('supplier', 'name companyName email mobile')
    .sort({ quantity: 1, name: 1 })
    .lean();

  const rows = products.map((p) => ({
    _id: p._id,
    sku: p.sku,
    name: p.name,
    category: p.category?.name || 'Uncategorized',
    supplier: p.supplier?.companyName || p.supplier?.name || 'Unknown',
    supplierEmail: p.supplier?.email || '',
    quantity: p.quantity,
    reorderLevel: p.reorderLevel,
    shortage: Math.max(0, p.reorderLevel - p.quantity),
    suggestedRestock: Math.max(10, p.reorderLevel * 2 - p.quantity),
    unit: p.unit,
    purchasePrice: p.purchasePrice,
    estimatedRestockCost: Number(
      (Math.max(10, p.reorderLevel * 2 - p.quantity) * p.purchasePrice).toFixed(2)
    ),
    stockStatus: computeStockStatus(p.quantity, p.reorderLevel),
  }));

  const summary = {
    totalFlagged: rows.length,
    outOfStockCount: rows.filter((r) => r.quantity === 0).length,
    lowStockCount: rows.filter((r) => r.quantity > 0).length,
    totalEstimatedRestockCost: Number(
      rows.reduce((sum, r) => sum + r.estimatedRestockCost, 0).toFixed(2)
    ),
  };

  return { rows, summary };
}

async function getTransactionsReport(query = {}) {
  const filter = {};
  if (query.transactionType) {
    filter.type = query.transactionType;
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

  const transactions = await InventoryTransaction.find(filter)
    .populate({
      path: 'product',
      select: 'name sku unit category supplier',
      populate: [
        { path: 'category', select: 'name' },
        { path: 'supplier', select: 'companyName' },
      ],
    })
    .sort({ transactionDate: -1 })
    .limit(500)
    .lean();

  const rows = transactions.map((t) => ({
    _id: t._id,
    reference: t.reference,
    productName: t.product?.name || 'Unknown',
    sku: t.product?.sku || 'N/A',
    category: t.product?.category?.name || 'Uncategorized',
    type: t.type,
    quantity: t.quantity,
    previousStock: t.previousStock,
    updatedStock: t.updatedStock,
    unitCost: t.unitCost,
    reason: t.reason,
    notes: t.notes || '',
    transactionDate: t.transactionDate,
  }));

  const summary = {
    totalTransactions: rows.length,
    stockInCount: rows.filter((r) => r.type === 'STOCK_IN').length,
    stockOutCount: rows.filter((r) => r.type === 'STOCK_OUT').length,
    totalStockInUnits: rows
      .filter((r) => r.type === 'STOCK_IN')
      .reduce((sum, r) => sum + r.quantity, 0),
    totalStockOutUnits: rows
      .filter((r) => r.type === 'STOCK_OUT')
      .reduce((sum, r) => sum + r.quantity, 0),
  };

  return { rows, summary };
}

async function getGroupedReport(groupBy = 'category') {
  const isSupplier = groupBy === 'supplier';
  const lookupCollection = isSupplier ? 'suppliers' : 'categories';
  const localField = isSupplier ? 'supplier' : 'category';

  const grouped = await Product.aggregate([
    { $match: { status: 'active' } },
    {
      $group: {
        _id: `$${localField}`,
        productCount: { $sum: 1 },
        totalUnits: { $sum: '$quantity' },
        totalPurchaseValue: { $sum: { $multiply: ['$quantity', '$purchasePrice'] } },
        totalSellingValue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
        lowStockCount: {
          $sum: {
            $cond: [
              { $and: [{ $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$reorderLevel'] }] },
              1,
              0,
            ],
          },
        },
        outOfStockCount: {
          $sum: { $cond: [{ $eq: ['$quantity', 0] }, 1, 0] },
        },
      },
    },
    {
      $lookup: {
        from: lookupCollection,
        localField: '_id',
        foreignField: '_id',
        as: 'entity',
      },
    },
    { $unwind: { path: '$entity', preserveNullAndEmptyArrays: true } },
    { $sort: { totalSellingValue: -1 } },
  ]);

  const rows = grouped.map((g) => ({
    _id: g._id,
    name: isSupplier ? g.entity?.companyName || g.entity?.name || 'Unknown' : g.entity?.name || 'Uncategorized',
    contact: isSupplier ? g.entity?.email || '' : g.entity?.slug || '',
    productCount: g.productCount,
    totalUnits: g.totalUnits,
    lowStockCount: g.lowStockCount,
    outOfStockCount: g.outOfStockCount,
    totalPurchaseValue: Number(g.totalPurchaseValue.toFixed(2)),
    totalSellingValue: Number(g.totalSellingValue.toFixed(2)),
    estimatedMargin: Number((g.totalSellingValue - g.totalPurchaseValue).toFixed(2)),
  }));

  const summary = rows.reduce(
    (acc, r) => {
      acc.groups += 1;
      acc.totalProducts += r.productCount;
      acc.totalUnits += r.totalUnits;
      acc.totalPurchaseValue += r.totalPurchaseValue;
      acc.totalSellingValue += r.totalSellingValue;
      return acc;
    },
    {
      groups: 0,
      totalProducts: 0,
      totalUnits: 0,
      totalPurchaseValue: 0,
      totalSellingValue: 0,
    }
  );
  summary.totalPurchaseValue = Number(summary.totalPurchaseValue.toFixed(2));
  summary.totalSellingValue = Number(summary.totalSellingValue.toFixed(2));

  return { rows, summary };
}

async function generateReport(query = {}) {
  const type = query.type || 'inventory';

  switch (type) {
    case 'low-stock':
      return { type, ...(await getLowStockReport(query)) };
    case 'out-of-stock':
      return { type, ...(await getLowStockReport({ ...query, onlyOutOfStock: 'true' })) };
    case 'supplier-wise':
      return { type, ...(await getGroupedReport('supplier')) };
    case 'category-wise':
      return { type, ...(await getGroupedReport('category')) };
    case 'transactions':
      return { type, ...(await getTransactionsReport(query)) };
    case 'valuation':
    case 'inventory':
    default:
      return { type, ...(await getInventoryReport(query)) };
  }
}

async function exportReportCsv(query = {}) {
  const report = await generateReport(query);
  const { type, rows } = report;

  let headers;
  if (type === 'transactions') {
    headers = [
      { label: 'Reference', key: 'reference' },
      { label: 'Product', key: 'productName' },
      { label: 'SKU', key: 'sku' },
      { label: 'Type', key: 'type' },
      { label: 'Quantity', key: 'quantity' },
      { label: 'Previous Stock', key: 'previousStock' },
      { label: 'Updated Stock', key: 'updatedStock' },
      { label: 'Unit Cost', key: 'unitCost' },
      { label: 'Reason', key: 'reason' },
      { label: 'Date', accessor: (r) => new Date(r.transactionDate).toISOString() },
    ];
  } else if (type === 'supplier-wise' || type === 'category-wise') {
    headers = [
      { label: type === 'supplier-wise' ? 'Supplier' : 'Category', key: 'name' },
      { label: 'Products', key: 'productCount' },
      { label: 'Total Units', key: 'totalUnits' },
      { label: 'Low Stock Items', key: 'lowStockCount' },
      { label: 'Out of Stock Items', key: 'outOfStockCount' },
      { label: 'Purchase Value', key: 'totalPurchaseValue' },
      { label: 'Selling Value', key: 'totalSellingValue' },
      { label: 'Estimated Margin', key: 'estimatedMargin' },
    ];
  } else if (type === 'low-stock' || type === 'out-of-stock') {
    headers = [
      { label: 'SKU', key: 'sku' },
      { label: 'Product Name', key: 'name' },
      { label: 'Category', key: 'category' },
      { label: 'Supplier', key: 'supplier' },
      { label: 'Current Stock', key: 'quantity' },
      { label: 'Reorder Level', key: 'reorderLevel' },
      { label: 'Suggested Restock', key: 'suggestedRestock' },
      { label: 'Est. Restock Cost', key: 'estimatedRestockCost' },
      { label: 'Status', key: 'stockStatus' },
    ];
  } else {
    headers = [
      { label: 'SKU', key: 'sku' },
      { label: 'Product Name', key: 'name' },
      { label: 'Category', key: 'category' },
      { label: 'Supplier', key: 'supplier' },
      { label: 'Quantity', key: 'quantity' },
      { label: 'Unit', key: 'unit' },
      { label: 'Reorder Level', key: 'reorderLevel' },
      { label: 'Purchase Price', key: 'purchasePrice' },
      { label: 'Selling Price', key: 'sellingPrice' },
      { label: 'Purchase Value', key: 'purchaseValue' },
      { label: 'Selling Value', key: 'sellingValue' },
      { label: 'Stock Status', key: 'stockStatus' },
    ];
  }

  return {
    filename: `nexstock-${type}-report-${new Date().toISOString().slice(0, 10)}.csv`,
    csv: buildCsv(headers, rows),
  };
}

module.exports = {
  getInventoryReport,
  getLowStockReport,
  getTransactionsReport,
  getGroupedReport,
  generateReport,
  exportReportCsv,
};
