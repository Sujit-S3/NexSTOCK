const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const reportService = require('../services/reportService');

const getInventoryReport = asyncHandler(async (req, res) => {
  const data = await reportService.generateReport({ ...req.query, type: req.query.type || 'inventory' });
  return sendSuccess(res, {
    message: 'Inventory report generated successfully',
    data,
  });
});

const getLowStockReport = asyncHandler(async (req, res) => {
  const data = await reportService.getLowStockReport(req.query);
  return sendSuccess(res, {
    message: 'Low stock report generated successfully',
    data: { type: 'low-stock', ...data },
  });
});

const getTransactionsReport = asyncHandler(async (req, res) => {
  const data = await reportService.getTransactionsReport(req.query);
  return sendSuccess(res, {
    message: 'Transactions report generated successfully',
    data: { type: 'transactions', ...data },
  });
});

const exportReport = asyncHandler(async (req, res) => {
  const format = req.query.format || 'csv';
  if (format === 'json') {
    const data = await reportService.generateReport(req.query);
    return sendSuccess(res, {
      message: 'Report exported successfully',
      data,
    });
  }

  const { filename, csv } = await reportService.exportReportCsv(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
});

module.exports = {
  getInventoryReport,
  getLowStockReport,
  getTransactionsReport,
  exportReport,
};
