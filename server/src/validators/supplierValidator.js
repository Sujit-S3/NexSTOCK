const { body, query } = require('express-validator');
const { validatePaginationQuery } = require('./commonValidators');

const createSupplierRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Supplier name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Supplier name must be between 2 and 100 characters'),
  body('companyName')
    .trim()
    .notEmpty()
    .withMessage('Company name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Company name must be between 2 and 120 characters'),
  body('contactPerson')
    .trim()
    .notEmpty()
    .withMessage('Contact person is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Contact person must be between 2 and 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('mobile')
    .trim()
    .notEmpty()
    .withMessage('Mobile number is required')
    .matches(/^[+]?[\d\s\-().]{7,20}$/)
    .withMessage('Mobile number must be 7 to 20 valid phone characters'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 250 })
    .withMessage('Address cannot exceed 250 characters'),
  body('city')
    .trim()
    .notEmpty()
    .withMessage('City is required')
    .isLength({ max: 80 })
    .withMessage('City cannot exceed 80 characters'),
  body('country')
    .trim()
    .notEmpty()
    .withMessage('Country is required')
    .isLength({ max: 80 })
    .withMessage('Country cannot exceed 80 characters'),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive'),
];

const updateSupplierRules = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Supplier name cannot be empty')
    .isLength({ min: 2, max: 100 })
    .withMessage('Supplier name must be between 2 and 100 characters'),
  body('companyName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Company name cannot be empty')
    .isLength({ min: 2, max: 120 })
    .withMessage('Company name must be between 2 and 120 characters'),
  body('contactPerson')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Contact person cannot be empty')
    .isLength({ min: 2, max: 100 })
    .withMessage('Contact person must be between 2 and 100 characters'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('mobile')
    .optional()
    .trim()
    .matches(/^[+]?[\d\s\-().]{7,20}$/)
    .withMessage('Mobile number must be 7 to 20 valid phone characters'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 250 })
    .withMessage('Address cannot exceed 250 characters'),
  body('city')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('City cannot be empty')
    .isLength({ max: 80 })
    .withMessage('City cannot exceed 80 characters'),
  body('country')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Country cannot be empty')
    .isLength({ max: 80 })
    .withMessage('Country cannot exceed 80 characters'),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive'),
];

const listSupplierQueryRules = [
  ...validatePaginationQuery,
  query('search').optional().trim().isLength({ max: 100 }),
  query('status').optional({ values: 'falsy' }).isIn(['active', 'inactive', 'all']),
  query('sortBy').optional().isIn(['name', 'companyName', 'city', 'country', 'createdAt']),
];

module.exports = {
  createSupplierRules,
  updateSupplierRules,
  listSupplierQueryRules,
};
