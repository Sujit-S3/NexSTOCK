const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'NexSTOCK Inventory & Stock Management API',
    version: '1.0.0',
    description:
      'RESTful API for NexSTOCK — Intelligent Inventory & Stock Management Platform (Cognifyz Technologies Level 3 Advanced, Task 5). Supports full CRUD for Products, Categories, Suppliers, atomic transaction-safe Stock In/Out movements, Dashboard Aggregations, and CSV/JSON Reporting.',
    contact: {
      name: 'NexSTOCK API Engineering',
    },
  },
  servers: [
    {
      url: '/api/v1',
      description: 'NexSTOCK API v1 Base Path',
    },
  ],
  tags: [
    { name: 'System', description: 'Health check and API specification endpoints' },
    { name: 'Products', description: 'Product catalog CRUD, search, filtering, and stock alerts' },
    { name: 'Categories', description: 'Category taxonomy CRUD with dependency checks' },
    { name: 'Suppliers', description: 'Supplier management CRUD with dependency checks' },
    { name: 'Transactions', description: 'Atomic append-only Stock In and Stock Out movements' },
    { name: 'Dashboard', description: 'MongoDB aggregation metrics and chart series' },
    { name: 'Reports', description: 'Dynamic inventory reports and sanitized CSV exports' },
  ],
  components: {
    schemas: {
      SuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { type: 'object' },
        },
      },
      ErrorDetail: {
        type: 'object',
        properties: {
          field: { type: 'string', example: 'sku' },
          message: { type: 'string', example: 'SKU already exists' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: { $ref: '#/components/schemas/ErrorDetail' },
          },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 50 },
          totalPages: { type: 'integer', example: 5 },
        },
      },
      ProductInput: {
        type: 'object',
        required: ['name', 'sku', 'category', 'supplier', 'purchasePrice', 'sellingPrice'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 140, example: 'ProBook Ultra 14 Laptop' },
          sku: { type: 'string', minLength: 2, maxLength: 50, example: 'ELEC-LAP-101' },
          description: { type: 'string', maxLength: 1000, example: '14-inch business ultrabook' },
          category: { type: 'string', example: '660000000000000000000001' },
          supplier: { type: 'string', example: '660000000000000000000002' },
          purchasePrice: { type: 'number', minimum: 0, example: 850.0 },
          sellingPrice: { type: 'number', minimum: 0, example: 1199.0 },
          quantity: { type: 'integer', minimum: 0, example: 25 },
          reorderLevel: { type: 'integer', minimum: 0, example: 8 },
          unit: { type: 'string', example: 'pcs' },
          imageUrl: { type: 'string', example: 'https://images.example.com/laptop.jpg' },
          status: { type: 'string', enum: ['active', 'archived'], example: 'active' },
        },
      },
      CategoryInput: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 80, example: 'Electronics' },
          description: { type: 'string', maxLength: 400, example: 'Computing & hardware devices' },
          icon: { type: 'string', example: 'bi-cpu' },
          color: { type: 'string', example: '#10B981' },
        },
      },
      SupplierInput: {
        type: 'object',
        required: ['name', 'companyName', 'contactPerson', 'email', 'mobile', 'city', 'country'],
        properties: {
          name: { type: 'string', example: 'Apex Global Supply' },
          companyName: { type: 'string', example: 'Apex Global Supply Corp.' },
          contactPerson: { type: 'string', example: 'Maya Lin' },
          email: { type: 'string', format: 'email', example: 'maya.lin@apexsupply.io' },
          mobile: { type: 'string', example: '+1-415-555-0192' },
          address: { type: 'string', example: '450 Market St, Suite 300' },
          city: { type: 'string', example: 'San Francisco' },
          country: { type: 'string', example: 'United States' },
          status: { type: 'string', enum: ['active', 'inactive'], example: 'active' },
        },
      },
      StockInInput: {
        type: 'object',
        required: ['product', 'quantity', 'reason'],
        properties: {
          product: { type: 'string', example: '660000000000000000000010' },
          quantity: { type: 'integer', minimum: 1, example: 20 },
          unitCost: { type: 'number', minimum: 0, example: 840.0 },
          reason: { type: 'string', example: 'Supplier purchase order #PO-4021' },
          notes: { type: 'string', example: 'Received at Dock B' },
          idempotencyKey: { type: 'string', example: 'restock-2026-001' },
        },
      },
      StockOutInput: {
        type: 'object',
        required: ['product', 'quantity', 'reason'],
        properties: {
          product: { type: 'string', example: '660000000000000000000010' },
          quantity: { type: 'integer', minimum: 1, example: 5 },
          reason: { type: 'string', example: 'Customer fulfillment #ORD-9182' },
          notes: { type: 'string', example: 'Dispatched via Express' },
          idempotencyKey: { type: 'string', example: 'dispatch-2026-001' },
        },
      },
    },
    parameters: {
      IdParam: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'string' },
        description: 'MongoDB ObjectId',
      },
    },
    responses: {
      BadRequest: {
        description: 'Bad request or business rule violation',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      NotFound: {
        description: 'Resource not found',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Conflict: {
        description: 'Duplicate key or dependency conflict',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Unprocessable: {
        description: 'Validation failed',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Check API and MongoDB connection health',
        responses: {
          200: { description: 'API and database are operational' },
          503: { description: 'Database disconnected' },
        },
      },
    },
    '/docs': {
      get: {
        tags: ['System'],
        summary: 'Interactive Swagger UI documentation',
        responses: { 200: { description: 'Swagger HTML interface' } },
      },
    },
    '/products': {
      get: {
        tags: ['Products'],
        summary: 'List products with search, filtering, sorting, and pagination',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'supplier', in: 'query', schema: { type: 'string' } },
          {
            name: 'stockStatus',
            in: 'query',
            schema: { type: 'string', enum: ['in-stock', 'low-stock', 'out-of-stock'] },
          },
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['active', 'archived', 'all'], default: 'active' },
          },
          {
            name: 'sortBy',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['name', 'sku', 'purchasePrice', 'sellingPrice', 'price', 'quantity', 'createdAt'],
            },
          },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: {
          200: { description: 'Paginated list of products' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
      post: {
        tags: ['Products'],
        summary: 'Create a new product',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } },
        },
        responses: {
          201: { description: 'Product created' },
          409: { $ref: '#/components/responses/Conflict' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
    },
    '/products/low-stock': {
      get: {
        tags: ['Products'],
        summary: 'List active products at or below their reorder level',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Paginated low-stock products' } },
      },
    },
    '/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Get product details and recent transaction history',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        responses: {
          200: { description: 'Product details' },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Products'],
        summary: 'Update product metadata (stock quantity must use Stock In / Stock Out)',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } },
        },
        responses: {
          200: { description: 'Product updated' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
      patch: {
        tags: ['Products'],
        summary: 'Partially update product metadata',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } },
        },
        responses: {
          200: { description: 'Product updated' },
          404: { $ref: '#/components/responses/NotFound' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
      delete: {
        tags: ['Products'],
        summary: 'Delete product or safely archive if transaction history exists',
        parameters: [
          { $ref: '#/components/parameters/IdParam' },
          { name: 'mode', in: 'query', schema: { type: 'string', enum: ['archive', 'hard'] } },
        ],
        responses: {
          200: { description: 'Product deleted or safely archived' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/categories': {
      get: {
        tags: ['Categories'],
        summary: 'List all categories with associated product counts',
        responses: { 200: { description: 'Paginated categories' } },
      },
      post: {
        tags: ['Categories'],
        summary: 'Create a category',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoryInput' } } },
        },
        responses: {
          201: { description: 'Category created' },
          409: { $ref: '#/components/responses/Conflict' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
    },
    '/categories/{id}': {
      get: {
        tags: ['Categories'],
        summary: 'Get category details and linked products',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        responses: {
          200: { description: 'Category retrieved' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Categories'],
        summary: 'Update category',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoryInput' } } },
        },
        responses: { 200: { description: 'Category updated' } },
      },
      delete: {
        tags: ['Categories'],
        summary: 'Delete category (blocked if referenced by products)',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        responses: {
          200: { description: 'Category deleted' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/suppliers': {
      get: {
        tags: ['Suppliers'],
        summary: 'List suppliers with product counts',
        responses: { 200: { description: 'Paginated suppliers' } },
      },
      post: {
        tags: ['Suppliers'],
        summary: 'Create supplier',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SupplierInput' } } },
        },
        responses: {
          201: { description: 'Supplier created' },
          409: { $ref: '#/components/responses/Conflict' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
    },
    '/suppliers/{id}': {
      get: {
        tags: ['Suppliers'],
        summary: 'Get supplier details and supplied products',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        responses: { 200: { description: 'Supplier retrieved' } },
      },
      put: {
        tags: ['Suppliers'],
        summary: 'Update supplier',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SupplierInput' } } },
        },
        responses: { 200: { description: 'Supplier updated' } },
      },
      delete: {
        tags: ['Suppliers'],
        summary: 'Delete supplier (blocked if referenced by products)',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        responses: {
          200: { description: 'Supplier deleted' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/transactions': {
      get: {
        tags: ['Transactions'],
        summary: 'List append-only inventory transactions with filtering & pagination',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 15 } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['STOCK_IN', 'STOCK_OUT'] } },
          { name: 'product', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: { description: 'Paginated transaction history' } },
      },
    },
    '/transactions/{id}': {
      get: {
        tags: ['Transactions'],
        summary: 'Get transaction audit details by ID',
        parameters: [{ $ref: '#/components/parameters/IdParam' }],
        responses: {
          200: { description: 'Transaction details' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/transactions/stock-in': {
      post: {
        tags: ['Transactions'],
        summary: 'Record atomic Stock In movement',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            schema: { type: 'string' },
            description: 'Unique key to prevent duplicate submissions',
          },
        ],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/StockInInput' } } },
        },
        responses: {
          201: { description: 'Stock In transaction committed' },
          200: { description: 'Idempotent replay of earlier transaction' },
          404: { $ref: '#/components/responses/NotFound' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
    },
    '/transactions/stock-out': {
      post: {
        tags: ['Transactions'],
        summary: 'Record atomic Stock Out movement with oversell prevention',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/StockOutInput' } } },
        },
        responses: {
          201: { description: 'Stock Out transaction committed' },
          400: { description: 'Insufficient inventory' },
          404: { $ref: '#/components/responses/NotFound' },
          422: { $ref: '#/components/responses/Unprocessable' },
        },
      },
    },
    '/dashboard/stats': {
      get: {
        tags: ['Dashboard'],
        summary: 'Aggregate KPI metrics across products, categories, suppliers, and transactions',
        responses: { 200: { description: 'Dashboard KPI statistics' } },
      },
    },
    '/dashboard/stock-movement': {
      get: {
        tags: ['Dashboard'],
        summary: 'Monthly Stock In vs Stock Out movement series',
        parameters: [{ name: 'months', in: 'query', schema: { type: 'integer', default: 6 } }],
        responses: { 200: { description: 'Monthly time-series data' } },
      },
    },
    '/dashboard/category-distribution': {
      get: {
        tags: ['Dashboard'],
        summary: 'Category product count and valuation breakdown',
        responses: { 200: { description: 'Category distribution list' } },
      },
    },
    '/dashboard/recent-activity': {
      get: {
        tags: ['Dashboard'],
        summary: 'Recent inventory transactions and low-stock alerts',
        responses: { 200: { description: 'Recent activity feed' } },
      },
    },
    '/reports/inventory': {
      get: {
        tags: ['Reports'],
        summary: 'Generate complete inventory or filtered valuation report',
        responses: { 200: { description: 'Inventory report dataset and summary' } },
      },
    },
    '/reports/low-stock': {
      get: {
        tags: ['Reports'],
        summary: 'Generate low-stock and out-of-stock restock report',
        responses: { 200: { description: 'Low-stock report dataset' } },
      },
    },
    '/reports/transactions': {
      get: {
        tags: ['Reports'],
        summary: 'Generate date-filtered stock movement report',
        responses: { 200: { description: 'Transactions report dataset' } },
      },
    },
    '/reports/export': {
      get: {
        tags: ['Reports'],
        summary: 'Export report as formula-injection-safe CSV or JSON',
        parameters: [
          {
            name: 'type',
            in: 'query',
            schema: {
              type: 'string',
              enum: [
                'inventory',
                'low-stock',
                'out-of-stock',
                'supplier-wise',
                'category-wise',
                'transactions',
                'valuation',
              ],
            },
          },
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['csv', 'json'], default: 'csv' } },
        ],
        responses: { 200: { description: 'CSV file download or JSON payload' } },
      },
    },
  },
};

module.exports = openApiSpec;
