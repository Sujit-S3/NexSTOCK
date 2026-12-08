const express = require('express');
const swaggerUi = require('swagger-ui-express');
const systemController = require('../controllers/systemController');
const openApiSpec = require('../docs/openapi');

const router = express.Router();

router.get('/health', systemController.getHealth);
router.get('/docs.json', (req, res) => res.json(openApiSpec));
router.use(
  '/docs',
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: 'NexSTOCK API Documentation',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  })
);

module.exports = router;
