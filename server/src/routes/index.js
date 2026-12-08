const express = require('express');
const requireDatabase = require('../middleware/requireDb');
const productRoutes = require('./productRoutes');
const categoryRoutes = require('./categoryRoutes');
const supplierRoutes = require('./supplierRoutes');
const transactionRoutes = require('./transactionRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const reportRoutes = require('./reportRoutes');
const systemRoutes = require('./systemRoutes');

const router = express.Router();

// System routes (health & Swagger docs) work even if DB is down
router.use('/', systemRoutes);

// All data API routes require an active database connection
router.use('/products', requireDatabase, productRoutes);
router.use('/categories', requireDatabase, categoryRoutes);
router.use('/suppliers', requireDatabase, supplierRoutes);
router.use('/transactions', requireDatabase, transactionRoutes);
router.use('/dashboard', requireDatabase, dashboardRoutes);
router.use('/reports', requireDatabase, reportRoutes);

module.exports = router;
