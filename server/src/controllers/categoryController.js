const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/apiResponse');
const categoryService = require('../services/categoryService');

const listCategories = asyncHandler(async (req, res) => {
  const { items, pagination } = await categoryService.listCategories(req.query);
  return sendPaginated(res, { data: items, pagination });
});

const getCategory = asyncHandler(async (req, res) => {
  const data = await categoryService.getCategoryById(req.params.id);
  return sendSuccess(res, {
    message: 'Category retrieved successfully',
    data,
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: category,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Category updated successfully',
    data: category,
  });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.deleteCategory(req.params.id);
  return sendSuccess(res, {
    message: 'Category deleted successfully',
    data: category,
  });
});

module.exports = {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
