const { body, query } = require('express-validator');
const { validatePaginationQuery, validateDateRangeQuery } = require('./commonValidators');

const stockInRules = [
  body('product')
    .notEmpty()
    .withMessage('Product is required')
    .isMongoId()
    .withMessage('Product must be a valid identifier'),
  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1, max: 1000000 })
    .withMessage('Quantity must be a positive integer')
    .toInt(),
  body('unitCost')
    .optional({ values: 'null' })
    .isFloat({ min: 0 })
    .withMessage('Unit cost cannot be negative')
    .toFloat(),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Reason is required')
    .isLength({ min: 2, max: 160 })
    .withMessage('Reason must be between 2 and 160 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
];

const stockOutRules = [
  body('product')
    .notEmpty()
    .withMessage('Product is required')
    .isMongoId()
    .withMessage('Product must be a valid identifier'),
  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1, max: 1000000 })
    .withMessage('Quantity must be a positive integer')
    .toInt(),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Reason is required')
    .isLength({ min: 2, max: 160 })
    .withMessage('Reason must be between 2 and 160 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
];

const listTransactionQueryRules = [
  ...validatePaginationQuery,
  ...validateDateRangeQuery,
  query('search').optional().trim().isLength({ max: 100 }),
  query('type').optional({ values: 'falsy' }).isIn(['STOCK_IN', 'STOCK_OUT']),
  query('product').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid product filter'),
  query('sortBy').optional().isIn(['transactionDate', 'quantity', 'type', 'reference']),
];

module.exports = {
  stockInRules,
  stockOutRules,
  listTransactionQueryRules,
};
