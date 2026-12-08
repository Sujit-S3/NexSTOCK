const { body, query } = require('express-validator');
const { validatePaginationQuery } = require('./commonValidators');

const createCategoryRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Category name must be between 2 and 80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 400 })
    .withMessage('Description cannot exceed 400 characters'),
  body('icon')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Icon name cannot exceed 60 characters')
    .matches(/^[a-zA-Z0-9\-_]+$/)
    .withMessage('Icon name contains invalid characters'),
  body('color')
    .optional()
    .trim()
    .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .withMessage('Color must be a valid hex code (e.g. #10B981)'),
];

const updateCategoryRules = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Category name cannot be empty')
    .isLength({ min: 2, max: 80 })
    .withMessage('Category name must be between 2 and 80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 400 })
    .withMessage('Description cannot exceed 400 characters'),
  body('icon')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Icon name cannot exceed 60 characters')
    .matches(/^[a-zA-Z0-9\-_]+$/)
    .withMessage('Icon name contains invalid characters'),
  body('color')
    .optional()
    .trim()
    .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .withMessage('Color must be a valid hex code (e.g. #10B981)'),
];

const listCategoryQueryRules = [
  ...validatePaginationQuery,
  query('search').optional().trim().isLength({ max: 100 }),
  query('sortBy').optional().isIn(['name', 'createdAt', 'updatedAt']),
];

module.exports = {
  createCategoryRules,
  updateCategoryRules,
  listCategoryQueryRules,
};
