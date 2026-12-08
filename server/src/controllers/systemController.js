const { getDbStatus } = require('../config/db');
const env = require('../config/env');

const getHealth = (req, res) => {
  const db = getDbStatus();
  const statusCode = db.connected ? 200 : 503;

  return res.status(statusCode).json({
    success: db.connected,
    message: db.connected
      ? 'NexSTOCK API and database are operational'
      : 'NexSTOCK API is running, but database is disconnected',
    data: {
      service: 'NexSTOCK Inventory API',
      version: '1.0.0',
      environment: env.nodeEnv,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: db,
    },
  });
};

module.exports = {
  getHealth,
};
