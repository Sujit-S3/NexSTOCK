const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function listSuppliers(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 50));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [
      { name: regex },
      { companyName: regex },
      { contactPerson: regex },
      { email: regex },
      { city: regex },
      { country: regex },
    ];
  }

  const sortField = ['name', 'companyName', 'city', 'country', 'createdAt'].includes(query.sortBy)
    ? query.sortBy
    : 'name';
  const sortOrder = query.order === 'desc' ? -1 : 1;

  const [suppliers, total, counts] = await Promise.all([
    Supplier.find(filter).sort({ [sortField]: sortOrder }).skip(skip).limit(limit).lean(),
    Supplier.countDocuments(filter),
    Product.aggregate([
      { $match: { status: 'active' } },
      {
        $group: {
          _id: '$supplier',
          productCount: { $sum: 1 },
          totalStock: { $sum: '$quantity' },
          totalPurchaseValue: { $sum: { $multiply: ['$quantity', '$purchasePrice'] } },
        },
      },
    ]),
  ]);

  const statsMap = new Map(counts.map((c) => [String(c._id), c]));

  const items = suppliers.map((sup) => {
    const stats = statsMap.get(String(sup._id));
    return {
      ...sup,
      productCount: stats?.productCount || 0,
      totalStock: stats?.totalStock || 0,
      totalPurchaseValue: Number((stats?.totalPurchaseValue || 0).toFixed(2)),
    };
  });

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

async function getSupplierById(id) {
  const supplier = await Supplier.findById(id).lean();
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }

  const [products, totalProducts] = await Promise.all([
    Product.find({ supplier: id })
      .select('name sku quantity reorderLevel purchasePrice sellingPrice status unit')
      .sort({ name: 1 })
      .limit(20)
      .lean(),
    Product.countDocuments({ supplier: id }),
  ]);

  return {
    supplier: {
      ...supplier,
      productCount: totalProducts,
    },
    products,
  };
}

async function createSupplier(payload) {
  const supplier = await Supplier.create({
    name: payload.name,
    companyName: payload.companyName,
    contactPerson: payload.contactPerson,
    email: payload.email,
    mobile: payload.mobile,
    address: payload.address || '',
    city: payload.city,
    country: payload.country,
    status: payload.status || 'active',
  });

  return {
    ...supplier.toObject(),
    productCount: 0,
    totalStock: 0,
    totalPurchaseValue: 0,
  };
}

async function updateSupplier(id, payload) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }

  const allowedFields = [
    'name',
    'companyName',
    'contactPerson',
    'email',
    'mobile',
    'address',
    'city',
    'country',
    'status',
  ];

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      supplier[field] = payload[field];
    }
  }

  await supplier.save();
  const productCount = await Product.countDocuments({ supplier: id, status: 'active' });

  return {
    ...supplier.toObject(),
    productCount,
  };
}

async function deleteSupplier(id) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }

  const referencedProducts = await Product.countDocuments({ supplier: id });
  if (referencedProducts > 0) {
    throw ApiError.conflict(
      'Cannot delete supplier while products are linked to it. Reassign or remove linked products first.',
      [{ field: 'supplier', message: `${referencedProducts} product(s) reference this supplier` }]
    );
  }

  await Supplier.deleteOne({ _id: id });
  return supplier;
}

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
