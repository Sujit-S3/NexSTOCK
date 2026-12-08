# NexSTOCK Automated Test Report

**Execution Command:** `npm test` (in `server/`)  
**Runner:** Jest v29.7.0 + Supertest v7.0.0 + JSDOM v25.0.1  
**Database Environment:** Isolated MongoDB 8.3 Replica Set (`rs0-test`, port `27019`, multi-document ACID transactions enabled)  
**Linting:** `npm run lint` (ESLint 9.39.5 across `server/` and `client/js/`) — **0 errors, 0 warnings**  

---

## Summary Results

- **Test Suites:** `5 passed, 5 total`
- **Test Cases:** `24 passed, 24 total`
- **Execution Time:** `16.753 s`
- **Database Seeding (`npm run seed:reset`):** `12` categories, `16` suppliers, `54` products, `154` reconciled transactions inserted cleanly with zero Mongoose warnings.

---

## Test Suite Breakdown

### 1. `tests/products.test.js` (8 / 8 passed)
- `POST /products` creates a product and initial opening stock transaction (`201`).
- `POST /products` rejects duplicate SKU with `409 Conflict`.
- `POST /products` validates invalid prices, negative quantity, and bad category ID (`422`).
- `GET /products` supports search, category filter, `stockStatus` filter, sorting, and pagination (`200`).
- `GET /products/low-stock` returns active items at or below reorder level (`200`).
- `GET /products/:id` rejects invalid MongoDB ObjectId with `400` and missing ID with `404`.
- `PUT` and `PATCH /products/:id` update metadata while blocking direct `quantity` bypass (`422`).
- `DELETE /products/:id` deletes product without transaction history and safely archives product with transaction history.

### 2. `tests/categoriesSuppliers.test.js` (2 / 2 passed)
- Category full CRUD lifecycle, slug generation, duplicate conflict (`409`), and deletion block when linked to products (`409`).
- Supplier full CRUD lifecycle, email/mobile validation (`422`), and deletion block when linked to products (`409`).

### 3. `tests/transactions.test.js` (6 / 6 passed)
- Stock-in and Stock-out update product quantity atomically and log append-only audit records.
- `Idempotency-Key` prevents duplicate stock submissions (`200` + `X-Idempotent-Replay: true`) and rejects mismatched payloads (`409`).
- Stock-out prevents negative inventory (`400`) and rejects invalid quantities (`422`).
- **Concurrency Safety**: 10 simultaneous Stock-out requests of 2 units each against available stock of 5 cannot cause overselling (`quantity >= 0`, `<= 2` succeeded, exact ledger reconciliation).
- **ACID Rollback**: Simulated mid-transaction failure aborts MongoDB transaction cleanly, leaving product stock and transaction count completely unchanged.
- `GET /transactions` filtering and `GET /transactions/:id` audit lookup.

### 4. `tests/dashboardReportsSystem.test.js` (3 / 3 passed)
- Dashboard aggregation endpoints (`/stats`, `/stock-movement`, `/category-distribution`, `/recent-activity`) return accurate live calculations.
- Reports and CSV export sanitize spreadsheet formula payloads (`=CMD(...)` escaped with leading single quote).
- System `/health`, `/docs.json`, unknown API route (`404`), malformed JSON (`400`), and database disconnection outage (`503`).

### 5. `tests/frontend.test.js` (5 / 5 passed)
- Fetch API client sends JSON headers, handles `204 No Content`, rejects non-OK `4xx`/`5xx` responses, and retries `GET` safely without retrying `POST`.
- SPA router resolves all 15 application routes and 404 fallback.
- Products page fetches API data, renders product rows dynamically, and renders Retry error state on network failure.
- Stock Out page prevents overselling inline before calling API and attaches `Idempotency-Key` header on valid submission.
- Frontend form validators detect invalid product, supplier, and category inputs.
