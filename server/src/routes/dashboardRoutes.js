const express = require('express');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.get('/stats', dashboardController.getStats);
router.get('/stock-movement', dashboardController.getStockMovement);
router.get('/category-distribution', dashboardController.getCategoryDistribution);
router.get('/recent-activity', dashboardController.getRecentActivity);

module.exports = router;
