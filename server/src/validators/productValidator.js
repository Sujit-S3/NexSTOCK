const { body, query } = require('express-validator');
const { validatePaginationQuery } = require('./commonValidators');

const ALLOWED_PRODUCT_SORT_FIELDS = [
  'name',
  'sku',
  'purchasePrice',
  'sellingPrice',
  'price',
  'quantity',
  'createdAt',
  'updatedAt',
];

const isSafeImageUrl = (value) => {
  if (!value) return true;
  if (value.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const createProductRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ min: 2, max: 140 })
    .withMessage('Product name must be between 2 and 140 characters'),
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('SKU is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('SKU must be between 2 and 50 characters')
    .matches(/^[A-Za-z0-9\-_]+$/)
    .withMessage('SKU may only contain letters, numbers, hyphens, and underscores'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category')
    .notEmpty()
    .withMessage('Category is required')
    .isMongoId()
    .withMessage('Category must be a valid identifier'),
  body('supplier')
    .notEmpty()
    .withMessage('Supplier is required')
    .isMongoId()
    .withMessage('Supplier must be a valid identifier'),
  body('purchasePrice')
    .notEmpty()
    .withMessage('Purchase price is required')
    .isFloat({ min: 0 })
    .withMessage('Purchase price must be a non-negative number')
    .toFloat(),
  body('sellingPrice')
    .notEmpty()
    .withMessage('Selling price is required')
    .isFloat({ min: 0 })
    .withMessage('Selling price must be a non-negative number')
    .toFloat(),
  body('quantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Quantity must be a non-negative integer')
    .toInt(),
  body('reorderLevel')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Reorder level must be a non-negative integer')
    .toInt(),
  body('unit')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Unit of measurement cannot be empty')
    .isLength({ max: 30 })
    .withMessage('Unit cannot exceed 30 characters'),
  body('imageUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Image URL cannot exceed 500 characters')
    .custom(isSafeImageUrl)
    .withMessage('Image URL must be a valid http(s) URL or local asset path'),
  body('status')
    .optional()
    .isIn(['active', 'archived'])
    .withMessage('Status must be active or archived'),
];

const updateProductRules = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Product name cannot be empty')
    .isLength({ min: 2, max: 140 })
    .withMessage('Product name must be between 2 and 140 characters'),
  body('sku')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('SKU cannot be empty')
    .isLength({ min: 2, max: 50 })
    .withMessage('SKU must be between 2 and 50 characters')
    .matches(/^[A-Za-z0-9\-_]+$/)
    .withMessage('SKU may only contain letters, numbers, hyphens, and underscores'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category')
    .optional()
    .isMongoId()
    .withMessage('Category must be a valid identifier'),
  body('supplier')
    .optional()
    .isMongoId()
    .withMessage('Supplier must be a valid identifier'),
  body('purchasePrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Purchase price must be a non-negative number')
    .toFloat(),
  body('sellingPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Selling price must be a non-negative number')
    .toFloat(),
  body('quantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Quantity must be a non-negative integer')
    .toInt(),
  body('reorderLevel')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Reorder level must be a non-negative integer')
    .toInt(),
  body('unit')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Unit of measurement cannot be empty')
    .isLength({ max: 30 })
    .withMessage('Unit cannot exceed 30 characters'),
  body('imageUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Image URL cannot exceed 500 characters')
    .custom(isSafeImageUrl)
    .withMessage('Image URL must be a valid http(s) URL or local asset path'),
  body('status')
    .optional()
    .isIn(['active', 'archived'])
    .withMessage('Status must be active or archived'),
];

const listProductQueryRules = [
  ...validatePaginationQuery,
  query('search').optional().trim().isLength({ max: 100 }).withMessage('Search query too long'),
  query('category')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Category filter must be a valid identifier'),
  query('supplier')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Supplier filter must be a valid identifier'),
  query('stockStatus')
    .optional({ values: 'falsy' })
    .isIn(['in-stock', 'low-stock', 'out-of-stock'])
    .withMessage('stockStatus must be in-stock, low-stock, or out-of-stock'),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(['active', 'archived', 'all'])
    .withMessage('status must be active, archived, or all'),
  query('sortBy')
    .optional({ values: 'falsy' })
    .isIn(ALLOWED_PRODUCT_SORT_FIELDS)
    .withMessage(`sortBy must be one of: ${ALLOWED_PRODUCT_SORT_FIELDS.join(', ')}`),
];

module.exports = {
  ALLOWED_PRODUCT_SORT_FIELDS,
  createProductRules,
  updateProductRules,
  listProductQueryRules,
};
