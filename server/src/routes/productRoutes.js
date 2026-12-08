const express = require('express');
const productController = require('../controllers/productController');
const validateRequest = require('../middleware/validate');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectIdParam } = require('../validators/commonValidators');
const {
  createProductRules,
  updateProductRules,
  listProductQueryRules,
} = require('../validators/productValidator');

const router = express.Router();

// Static route registered before dynamic :id route
router.get('/low-stock', listProductQueryRules, validateRequest, productController.getLowStockProducts);

router.get('/', listProductQueryRules, validateRequest, productController.listProducts);
router.post('/', writeLimiter, createProductRules, validateRequest, productController.createProduct);

router.get('/:id', validateObjectIdParam('id'), validateRequest, productController.getProduct);
router.put(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  updateProductRules,
  validateRequest,
  productController.updateProduct
);
router.patch(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  updateProductRules,
  validateRequest,
  productController.updateProduct
);
router.delete(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  validateRequest,
  productController.deleteProduct
);

module.exports = router;
