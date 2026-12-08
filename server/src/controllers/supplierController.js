const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/apiResponse');
const supplierService = require('../services/supplierService');

const listSuppliers = asyncHandler(async (req, res) => {
  const { items, pagination } = await supplierService.listSuppliers(req.query);
  return sendPaginated(res, { data: items, pagination });
});

const getSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.getSupplierById(req.params.id);
  return sendSuccess(res, {
    message: 'Supplier retrieved successfully',
    data,
  });
});

const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Supplier created successfully',
    data: supplier,
  });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplier(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Supplier updated successfully',
    data: supplier,
  });
});

const deleteSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.deleteSupplier(req.params.id);
  return sendSuccess(res, {
    message: 'Supplier deleted successfully',
    data: supplier,
  });
});

module.exports = {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
