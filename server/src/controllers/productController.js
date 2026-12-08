const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/apiResponse');
const productService = require('../services/productService');

const listProducts = asyncHandler(async (req, res) => {
  const { items, pagination } = await productService.listProducts(req.query);
  return sendPaginated(res, { data: items, pagination });
});

const getLowStockProducts = asyncHandler(async (req, res) => {
  const { items, pagination } = await productService.getLowStockProducts(req.query);
  return sendPaginated(res, { data: items, pagination });
});

const getProduct = asyncHandler(async (req, res) => {
  const result = await productService.getProductById(req.params.id);
  return sendSuccess(res, {
    message: 'Product retrieved successfully',
    data: result,
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product created successfully',
    data: product,
  });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Product updated successfully',
    data: product,
  });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const result = await productService.deleteProduct(req.params.id, { mode: req.query.mode });
  const message = result.archived
    ? 'Product has transaction history and was safely archived to preserve audit records'
    : 'Product deleted successfully';

  return sendSuccess(res, {
    statusCode: 200,
    message,
    data: result,
  });
});

module.exports = {
  listProducts,
  getLowStockProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
};
