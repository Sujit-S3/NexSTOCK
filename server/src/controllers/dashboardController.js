const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const dashboardService = require('../services/dashboardService');

const getStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getDashboardStats();
  return sendSuccess(res, {
    message: 'Dashboard statistics retrieved successfully',
    data: stats,
  });
});

const getStockMovement = asyncHandler(async (req, res) => {
  const data = await dashboardService.getStockMovement(req.query.months);
  return sendSuccess(res, {
    message: 'Stock movement metrics retrieved successfully',
    data,
  });
});

const getCategoryDistribution = asyncHandler(async (req, res) => {
  const data = await dashboardService.getCategoryDistribution();
  return sendSuccess(res, {
    message: 'Category distribution retrieved successfully',
    data,
  });
});

const getRecentActivity = asyncHandler(async (req, res) => {
  const data = await dashboardService.getRecentActivity(req.query.limit);
  return sendSuccess(res, {
    message: 'Recent activity retrieved successfully',
    data,
  });
});

module.exports = {
  getStats,
  getStockMovement,
  getCategoryDistribution,
  getRecentActivity,
};
