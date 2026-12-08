# NexSTOCK RESTful API Documentation

**Base URL:** `/api/v1`  
**Interactive Swagger UI:** `http://localhost:5000/api/v1/docs`  
**OpenAPI 3.0 JSON Spec:** `http://localhost:5000/api/v1/docs.json`  
**Postman Collection:** [`postman/NexSTOCK.postman_collection.json`](postman/NexSTOCK.postman_collection.json)

---

## Standard Response Formats

### Success Response
```json
{
  "success": true,
  "message": "Product created successfully",
  "data": {}
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 54,
    "totalPages": 6
  }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "sku",
      "message": "SKU \"NX-LAP-001\" already exists"
    }
  ]
}
```

---

## Endpoints Reference

### System
| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | API & MongoDB health + replica-set transaction capability | `200`, `503` |
| `GET` | `/api/v1/docs` | Interactive Swagger UI | `200` |
| `GET` | `/api/v1/docs.json` | Raw OpenAPI 3.0.3 JSON specification | `200` |

### Products
| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/products` | List products (`page`, `limit`, `search`, `category`, `supplier`, `stockStatus`, `status`, `sortBy`, `order`) | `200`, `422` |
| `GET` | `/api/v1/products/low-stock` | List active products where `quantity <= reorderLevel` | `200` |
| `GET` | `/api/v1/products/:id` | Get product details + recent 10 transactions | `200`, `400`, `404` |
| `POST` | `/api/v1/products` | Create product (auto-records opening `STOCK_IN` if `quantity > 0`) | `201`, `409`, `422` |
| `PUT` | `/api/v1/products/:id` | Update product metadata (blocks direct `quantity` bypass) | `200`, `400`, `404`, `409`, `422` |
| `PATCH` | `/api/v1/products/:id` | Partially update product metadata | `200`, `400`, `404`, `409`, `422` |
| `DELETE` | `/api/v1/products/:id` | Hard-delete if no transactions exist; safely archive if transaction history exists | `200`, `400`, `404`, `409` |

### Categories
| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/categories` | List categories with live product counts and valuations | `200` |
| `GET` | `/api/v1/categories/:id` | Get category details & linked products | `200`, `400`, `404` |
| `POST` | `/api/v1/categories` | Create category (auto-generates unique slug) | `201`, `409`, `422` |
| `PUT` | `/api/v1/categories/:id` | Update category | `200`, `400`, `404`, `409`, `422` |
| `DELETE` | `/api/v1/categories/:id` | Delete category (blocked with `409` if referenced by products) | `200`, `400`, `404`, `409` |

### Suppliers
| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/suppliers` | List suppliers with product counts and purchase valuation | `200` |
| `GET` | `/api/v1/suppliers/:id` | Get supplier details & supplied products | `200`, `400`, `404` |
| `POST` | `/api/v1/suppliers` | Register supplier | `201`, `409`, `422` |
| `PUT` | `/api/v1/suppliers/:id` | Update supplier | `200`, `400`, `404`, `409`, `422` |
| `DELETE` | `/api/v1/suppliers/:id` | Delete supplier (blocked with `409` if referenced by products) | `200`, `400`, `404`, `409` |

### Inventory Transactions
| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/transactions` | List append-only transactions (`search`, `type`, `product`, `startDate`, `endDate`, `page`, `limit`) | `200`, `422` |
| `GET` | `/api/v1/transactions/:id` | Get transaction audit record | `200`, `400`, `404` |
| `POST` | `/api/v1/transactions/stock-in` | Atomic Stock In (supports `Idempotency-Key` header) | `201`, `200`, `404`, `409`, `422` |
| `POST` | `/api/v1/transactions/stock-out` | Atomic Stock Out with oversell prevention & `Idempotency-Key` | `201`, `200`, `400`, `404`, `409`, `422` |

### Dashboard & Reports
| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/stats` | Aggregated KPI totals | `200` |
| `GET` | `/api/v1/dashboard/stock-movement` | Monthly Stock In vs Stock Out time-series | `200` |
| `GET` | `/api/v1/dashboard/category-distribution` | Category product count & valuation breakdown | `200` |
| `GET` | `/api/v1/dashboard/recent-activity` | Latest transactions and low-stock watchlist | `200` |
| `GET` | `/api/v1/reports/inventory` | Inventory or grouped valuation report | `200` |
| `GET` | `/api/v1/reports/low-stock` | Low-stock & out-of-stock replenishment report | `200` |
| `GET` | `/api/v1/reports/transactions` | Date-range filtered stock movement report | `200` |
| `GET` | `/api/v1/reports/export` | Sanitized CSV (`format=csv`) or JSON (`format=json`) export | `200` |
