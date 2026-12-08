const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function listCategories(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 50));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { slug: regex }];
  }

  const sortField = ['name', 'createdAt', 'updatedAt'].includes(query.sortBy)
    ? query.sortBy
    : 'name';
  const sortOrder = query.order === 'desc' ? -1 : 1;

  const [categories, total, counts] = await Promise.all([
    Category.find(filter).sort({ [sortField]: sortOrder }).skip(skip).limit(limit).lean(),
    Category.countDocuments(filter),
    Product.aggregate([
      { $match: { status: 'active' } },
      {
        $group: {
          _id: '$category',
          productCount: { $sum: 1 },
          totalStock: { $sum: '$quantity' },
          totalValue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
        },
      },
    ]),
  ]);

  const statsMap = new Map(counts.map((c) => [String(c._id), c]));

  const items = categories.map((cat) => {
    const stats = statsMap.get(String(cat._id));
    return {
      ...cat,
      productCount: stats?.productCount || 0,
      totalStock: stats?.totalStock || 0,
      totalValue: Number((stats?.totalValue || 0).toFixed(2)),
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

async function getCategoryById(id) {
  const category = await Category.findById(id).lean();
  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  const [products, totalProducts] = await Promise.all([
    Product.find({ category: id })
      .select('name sku quantity reorderLevel sellingPrice status unit')
      .sort({ name: 1 })
      .limit(20)
      .lean(),
    Product.countDocuments({ category: id }),
  ]);

  return {
    category: {
      ...category,
      productCount: totalProducts,
    },
    products,
  };
}

async function createCategory(payload) {
  const category = await Category.create({
    name: payload.name,
    description: payload.description || '',
    icon: payload.icon || 'bi-tag',
    color: payload.color || '#10B981',
  });
  return {
    ...category.toObject(),
    productCount: 0,
    totalStock: 0,
    totalValue: 0,
  };
}

async function updateCategory(id, payload) {
  const category = await Category.findById(id);
  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  const allowedFields = ['name', 'description', 'icon', 'color'];
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      category[field] = payload[field];
    }
  }

  await category.save();

  const productCount = await Product.countDocuments({ category: id, status: 'active' });
  return {
    ...category.toObject(),
    productCount,
  };
}

async function deleteCategory(id) {
  const category = await Category.findById(id);
  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  const referencedProducts = await Product.countDocuments({ category: id });
  if (referencedProducts > 0) {
    throw ApiError.conflict(
      'Cannot delete category while products are linked to it. Reassign or remove linked products first.',
      [{ field: 'category', message: `${referencedProducts} product(s) reference this category` }]
    );
  }

  await Category.deleteOne({ _id: id });
  return category;
}

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
