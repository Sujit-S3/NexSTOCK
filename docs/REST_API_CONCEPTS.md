# RESTful API Architecture & Full-Stack Integration Guide

This document explains the core architectural principles demonstrated in **NexSTOCK** for **Cognifyz Technologies — Level 3 Advanced, Task 5: API Integration and Front-End Interaction**.

---

## 1. RESTful API Principles

NexSTOCK organizes every capability around nouns (resources) under the versioned base path `/api/v1`:

- **Resource-Oriented URIs**: `/products`, `/categories`, `/suppliers`, `/transactions`, `/dashboard`, `/reports`.
- **Stateless Requests**: Each HTTP request carries all parameters, headers (`Content-Type`, `Idempotency-Key`), and identifiers required for the server to execute independently.
- **Uniform Standardized Envelopes**:
  - Success: `{ "success": true, "message": "...", "data": ... }`
  - Paginated: `{ "success": true, "data": [...], "pagination": { "page", "limit", "total", "totalPages" } }`
  - Error: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`
- **Route Ordering**: Static sub-routes (`/products/low-stock`, `/transactions/stock-in`, `/transactions/stock-out`) are registered before dynamic `:id` parameter routes so path segments are never misinterpreted as MongoDB ObjectIds.

---

## 2. CRUD Operations Mapping

| Operation | HTTP Method | Endpoint Pattern | Description |
| :--- | :--- | :--- | :--- |
| Create | `POST` | `/api/v1/products` | Creates a new resource and returns `201 Created` |
| Read (List) | `GET` | `/api/v1/products?page=1&limit=10` | Retrieves paginated/filtered collections (`200 OK`) |
| Read (Single) | `GET` | `/api/v1/products/:id` | Retrieves a specific resource by MongoDB `_id` (`200 OK`) |
| Update (Full) | `PUT` | `/api/v1/products/:id` | Updates validated product fields (`200 OK`) |
| Update (Partial) | `PATCH` | `/api/v1/products/:id` | Partially modifies specific attributes (`200 OK`) |
| Delete / Archive | `DELETE` | `/api/v1/products/:id` | Deletes unused items or safely archives audited items (`200 OK`) |

---

## 3. HTTP Methods & Status Codes

NexSTOCK uses semantic HTTP status codes:
- `200 OK` — Successful read, update, archive/delete, or idempotent replay.
- `201 Created` — New product, category, supplier, or stock transaction committed.
- `400 Bad Request` — Malformed JSON, invalid MongoDB ObjectId (`CastError`), or business rule failure such as insufficient stock.
- `404 Not Found` — Requested record or API endpoint does not exist.
- `409 Conflict` — Duplicate SKU/email/slug, deleting a category/supplier referenced by products, or `Idempotency-Key` payload mismatch.
- `422 Unprocessable Entity` — Express-validator or Mongoose schema field validation failures, or attempting to bypass stock audit history via product edit.
- `429 Too Many Requests` — Rate limit threshold exceeded.
- `500 Internal Server Error` — Sanitized unexpected server fault (no stack traces or credentials leaked).
- `503 Service Unavailable` — MongoDB disconnected or unavailable.

---

## 4. Server-Client Communication & Fetch API

The frontend communicates exclusively with `/api/v1` via `client/js/services/api.js`:

1. **Explicit Status Checking**: Because native `fetch()` only rejects on network errors and *not* HTTP `4xx`/`5xx`, `apiRequest()` explicitly checks `if (!response.ok)` and raises a structured `ApiClientError` with parsed field errors.
2. **Request Cancellation (`AbortController`)**: Debounced search and filter operations use `createAbortScope()` so obsolete in-flight requests are aborted when the user types newer characters, preventing stale responses from overwriting newer UI state.
3. **Timeouts & Safe Retries**: Every request enforces a configurable `12000ms` timeout via `AbortController`. Only safe read requests (`GET`/`HEAD`) automatically retry transient network or `502`/`503` errors; write operations (`POST`/`PUT`/`PATCH`/`DELETE`) never auto-retry blindly, and stock movements carry unique `Idempotency-Key` headers.
4. **Separation of Concerns**: Domain services (`productService.js`, `categoryService.js`, `supplierService.js`, `transactionService.js`, `dashboardService.js`, `reportService.js`) expose clean async methods consumed by page modules (`client/js/pages/*`), separating network transport from DOM rendering.

---

## 5. Asynchronous Programming & Dynamic DOM Rendering

- Every page view uses `async/await` with `Promise.all` for concurrent initial fetches (e.g., loading categories, suppliers, and products together, or loading all 4 dashboard aggregations in parallel).
- While awaiting API responses, pages display animated skeleton loaders.
- User-supplied data is rendered exclusively through safe DOM APIs (`document.createElement` + `textContent` in `client/js/utils/dom.js`) rather than raw `innerHTML` interpolation, preventing DOM XSS vulnerabilities.
- Chart.js instances are tracked in `client/js/components/charts.js` and explicitly destroyed before re-rendering on filter changes, theme switches, or route navigation.

---

## 6. MongoDB Integration & Transaction Safety

- **Models & Indexes**: Five Mongoose schemas (`Product`, `Category`, `Supplier`, `InventoryTransaction`, `IdempotencyRecord`) define strict types, validators, virtual `stockStatus`, and indexes on `sku`, `name`, `category`, `supplier`, `status`, and `transactionDate`.
- **Append-Only Ledger**: `InventoryTransaction` blocks `updateOne`, `updateMany`, `findOneAndUpdate`, and `replaceOne` at the Mongoose hook layer so audit records cannot be mutated.
- **Atomic Stock Protection**: Stock Out uses an atomic conditional `findOneAndUpdate({ _id, status: 'active', quantity: { $gte: qty } }, { $inc: { quantity: -qty } })` paired with MongoDB multi-document ACID transactions (`session.withTransaction()`) on replica-set deployments, eliminating overselling under concurrent load.
