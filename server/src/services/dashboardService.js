const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const InventoryTransaction = require('../models/InventoryTransaction');

async function getDashboardStats() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    productStats,
    archivedCount,
    supplierStats,
    totalCategories,
    totalTransactions,
    tx30d,
  ] = await Promise.all([
    Product.aggregate([
      { $match: { status: 'active' } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalStockUnits: { $sum: '$quantity' },
          totalPurchaseValue: { $sum: { $multiply: ['$quantity', '$purchasePrice'] } },
          totalSellingValue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
          outOfStockProducts: {
            $sum: { $cond: [{ $eq: ['$quantity', 0] }, 1, 0] },
          },
          lowStockProducts: {
            $sum: {
              $cond: [
                {
                  $and: [{ $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$reorderLevel'] }],
                },
                1,
                0,
              ],
            },
          },
          inStockProducts: {
            $sum: { $cond: [{ $gt: ['$quantity', '$reorderLevel'] }, 1, 0] },
          },
        },
      },
    ]),
    Product.countDocuments({ status: 'archived' }),
    Supplier.aggregate([
      {
        $group: {
          _id: null,
          totalSuppliers: { $sum: 1 },
          activeSuppliers: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
        },
      },
    ]),
    Category.countDocuments(),
    InventoryTransaction.countDocuments(),
    InventoryTransaction.aggregate([
      { $match: { transactionDate: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: '$type',
          units: { $sum: '$quantity' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const p = productStats[0] || {
    totalProducts: 0,
    totalStockUnits: 0,
    totalPurchaseValue: 0,
    totalSellingValue: 0,
    outOfStockProducts: 0,
    lowStockProducts: 0,
    inStockProducts: 0,
  };
  const s = supplierStats[0] || { totalSuppliers: 0, activeSuppliers: 0 };

  const stockIn30d = tx30d.find((x) => x._id === 'STOCK_IN') || { units: 0, count: 0 };
  const stockOut30d = tx30d.find((x) => x._id === 'STOCK_OUT') || { units: 0, count: 0 };

  return {
    totalProducts: p.totalProducts,
    archivedProducts: archivedCount,
    totalStockUnits: p.totalStockUnits,
    totalPurchaseValue: Number(p.totalPurchaseValue.toFixed(2)),
    totalSellingValue: Number(p.totalSellingValue.toFixed(2)),
    potentialProfit: Number((p.totalSellingValue - p.totalPurchaseValue).toFixed(2)),
    lowStockProducts: p.lowStockProducts,
    outOfStockProducts: p.outOfStockProducts,
    inStockProducts: p.inStockProducts,
    activeSuppliers: s.activeSuppliers,
    totalSuppliers: s.totalSuppliers,
    totalCategories,
    totalTransactions,
    recent30Days: {
      stockInUnits: stockIn30d.units,
      stockInCount: stockIn30d.count,
      stockOutUnits: stockOut30d.units,
      stockOutCount: stockOut30d.count,
    },
  };
}

async function getStockMovement(months = 6) {
  const safeMonths = Math.min(24, Math.max(1, parseInt(months, 10) || 6));
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - (safeMonths - 1));
  startDate.setDate(1);
  startDate.setHours(0, 0, 0, 0);

  const [monthlyRaw, totalsRaw] = await Promise.all([
    InventoryTransaction.aggregate([
      { $match: { transactionDate: { $gte: startDate } } },
      {
        $group: {
          _id: {
            year: { $year: '$transactionDate' },
            month: { $month: '$transactionDate' },
            type: '$type',
          },
          totalQuantity: { $sum: '$quantity' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    InventoryTransaction.aggregate([
      {
        $group: {
          _id: '$type',
          totalQuantity: { $sum: '$quantity' },
          transactionCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  const seriesMap = new Map();
  const cursor = new Date(startDate);
  const now = new Date();

  while (
    cursor.getFullYear() < now.getFullYear() ||
    (cursor.getFullYear() === now.getFullYear() && cursor.getMonth() <= now.getMonth())
  ) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth() + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    seriesMap.set(key, {
      period: key,
      label: `${monthNames[month - 1]} ${year}`,
      stockIn: 0,
      stockOut: 0,
      stockInCount: 0,
      stockOutCount: 0,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  for (const row of monthlyRaw) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    const entry = seriesMap.get(key);
    if (entry) {
      if (row._id.type === 'STOCK_IN') {
        entry.stockIn = row.totalQuantity;
        entry.stockInCount = row.count;
      } else if (row._id.type === 'STOCK_OUT') {
        entry.stockOut = row.totalQuantity;
        entry.stockOutCount = row.count;
      }
    }
  }

  const stockInTotals = totalsRaw.find((t) => t._id === 'STOCK_IN') || {
    totalQuantity: 0,
    transactionCount: 0,
  };
  const stockOutTotals = totalsRaw.find((t) => t._id === 'STOCK_OUT') || {
    totalQuantity: 0,
    transactionCount: 0,
  };

  return {
    monthly: Array.from(seriesMap.values()),
    summary: {
      stockInUnits: stockInTotals.totalQuantity,
      stockInTransactions: stockInTotals.transactionCount,
      stockOutUnits: stockOutTotals.totalQuantity,
      stockOutTransactions: stockOutTotals.transactionCount,
    },
  };
}

async function getCategoryDistribution() {
  const distribution = await Category.aggregate([
    {
      $lookup: {
        from: 'products',
        let: { catId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [{ $eq: ['$category', '$$catId'] }, { $eq: ['$status', 'active'] }],
              },
            },
          },
        ],
        as: 'products',
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        slug: 1,
        color: 1,
        icon: 1,
        productCount: { $size: '$products' },
        totalUnits: { $sum: '$products.quantity' },
        purchaseValue: {
          $sum: {
            $map: {
              input: '$products',
              as: 'p',
              in: { $multiply: ['$$p.quantity', '$$p.purchasePrice'] },
            },
          },
        },
        sellingValue: {
          $sum: {
            $map: {
              input: '$products',
              as: 'p',
              in: { $multiply: ['$$p.quantity', '$$p.sellingPrice'] },
            },
          },
        },
      },
    },
    { $sort: { sellingValue: -1, productCount: -1, name: 1 } },
  ]);

  return distribution.map((item) => ({
    ...item,
    purchaseValue: Number((item.purchaseValue || 0).toFixed(2)),
    sellingValue: Number((item.sellingValue || 0).toFixed(2)),
  }));
}

async function getRecentActivity(limit = 10) {
  const safeLimit = Math.min(30, Math.max(1, parseInt(limit, 10) || 10));

  const [transactions, lowStockAlerts] = await Promise.all([
    InventoryTransaction.find()
      .populate({
        path: 'product',
        select: 'name sku unit category',
        populate: { path: 'category', select: 'name color' },
      })
      .sort({ transactionDate: -1 })
      .limit(safeLimit)
      .lean(),
    Product.find({
      status: 'active',
      $expr: { $lte: ['$quantity', '$reorderLevel'] },
    })
      .populate('category', 'name color')
      .select('name sku quantity reorderLevel unit sellingPrice')
      .sort({ quantity: 1 })
      .limit(8),
  ]);

  return {
    transactions,
    lowStockAlerts,
  };
}

module.exports = {
  getDashboardStats,
  getStockMovement,
  getCategoryDistribution,
  getRecentActivity,
};
