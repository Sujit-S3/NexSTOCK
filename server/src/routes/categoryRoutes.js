const express = require('express');
const categoryController = require('../controllers/categoryController');
const validateRequest = require('../middleware/validate');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectIdParam } = require('../validators/commonValidators');
const {
  createCategoryRules,
  updateCategoryRules,
  listCategoryQueryRules,
} = require('../validators/categoryValidator');

const router = express.Router();

router.get('/', listCategoryQueryRules, validateRequest, categoryController.listCategories);
router.post(
  '/',
  writeLimiter,
  createCategoryRules,
  validateRequest,
  categoryController.createCategory
);
router.get('/:id', validateObjectIdParam('id'), validateRequest, categoryController.getCategory);
router.put(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  updateCategoryRules,
  validateRequest,
  categoryController.updateCategory
);
router.delete(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  validateRequest,
  categoryController.deleteCategory
);

module.exports = router;
