const { query } = require('express-validator');
const { validateDateRangeQuery } = require('./commonValidators');

const reportQueryRules = [
  ...validateDateRangeQuery,
  query('type')
    .optional({ values: 'falsy' })
    .isIn([
      'inventory',
      'low-stock',
      'out-of-stock',
      'supplier-wise',
      'category-wise',
      'transactions',
      'valuation',
    ])
    .withMessage('Invalid report type'),
  query('category').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid category filter'),
  query('supplier').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid supplier filter'),
  query('transactionType').optional({ values: 'falsy' }).isIn(['STOCK_IN', 'STOCK_OUT']),
  query('format').optional({ values: 'falsy' }).isIn(['json', 'csv']),
];

module.exports = {
  reportQueryRules,
};
