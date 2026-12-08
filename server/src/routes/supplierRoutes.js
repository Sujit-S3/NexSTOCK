const express = require('express');
const supplierController = require('../controllers/supplierController');
const validateRequest = require('../middleware/validate');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectIdParam } = require('../validators/commonValidators');
const {
  createSupplierRules,
  updateSupplierRules,
  listSupplierQueryRules,
} = require('../validators/supplierValidator');

const router = express.Router();

router.get('/', listSupplierQueryRules, validateRequest, supplierController.listSuppliers);
router.post(
  '/',
  writeLimiter,
  createSupplierRules,
  validateRequest,
  supplierController.createSupplier
);
router.get('/:id', validateObjectIdParam('id'), validateRequest, supplierController.getSupplier);
router.put(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  updateSupplierRules,
  validateRequest,
  supplierController.updateSupplier
);
router.delete(
  '/:id',
  writeLimiter,
  validateObjectIdParam('id'),
  validateRequest,
  supplierController.deleteSupplier
);

module.exports = router;
