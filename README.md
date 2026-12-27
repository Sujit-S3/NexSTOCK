# NexSTOCK — Intelligent Inventory & Stock Management Platform

> **Manage Smarter. Track Better. Grow Faster.**

**NexSTOCK** is a full-stack, production-style inventory and stock management platform built for **Cognifyz Technologies — Level 3 Advanced, Task 5: API Integration and Front-End Interaction**.

It demonstrates real-time server-client communication between a modular **Vanilla ES6+ JavaScript SPA** (using the native Fetch API, Bootstrap 5, and Chart.js) and a **Node.js / Express.js RESTful API** backed by **MongoDB & Mongoose**.

---

## Key Features

- **15-Page Single-Page Application (SPA)**: Client-side History API routing with zero unnecessary page reloads across Dashboard, Products, Add/Edit/View Product, Categories, Suppliers, Stock In, Stock Out, Transaction History, Analytics, Reports, Settings, API Docs, and 404 Not Found.
- **Enterprise Design System**: Graphite (`#0D1117`), Emerald (`#10B981`), Mint (`#6EE7B7`), Ivory (`#F8FAFC`), and Slate (`#64748B`) palette with Dark & Light themes, Space Grotesk + Inter typography, glassmorphism surfaces, skeleton loading states, animated KPI counters, toast notifications, and accessible confirmation dialogs.
- **Complete CRUD & Audit Integrity**: Full Product, Category, and Supplier management with dependency protection (`409 Conflict`), audit-safe product archival when transaction history exists, and blocked direct stock mutation during ordinary product edits.
- **Transaction-Safe Stock Management**: Atomic Stock In and Stock Out operations with `Idempotency-Key` duplicate prevention, negative/oversell prevention, concurrent write protection, and MongoDB multi-document ACID transactions.
- **Live Analytics & Sanitized Reporting**: MongoDB aggregation pipelines powering 5 interactive Chart.js visualizations and 7 dynamic report types with formula-injection-safe CSV export and print-ready layouts.
- **Interactive API Docs & Testing**: Built-in Swagger/OpenAPI 3.0 UI, Postman collection & environment, Jest + Supertest + JSDOM automated test suite, and an idempotent seed script.

---

## Technology Stack

- **Frontend**: HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, Vanilla ES6+ JavaScript (ES Modules), Native Fetch API, Chart.js 4, Google Fonts (`Space Grotesk`, `Inter`).
- **Backend**: Node.js, Express.js, MongoDB, Mongoose, `dotenv`, `cors`, `helmet`, `express-rate-limit`, `express-validator`, `swagger-ui-express`, `compression`, `morgan`.
- **Testing & Tooling**: Jest, Supertest, JSDOM, Postman, ESLint, Prettier, Nodemon.

---

## Architecture Diagram

```text
+-------------------------------------------------------------------+
|                   NexSTOCK SPA Client (client/)                   |
|  index.html + ES6 Modules (router.js, pages/*, components/*)      |
|  Centralized Fetch Client (services/api.js, AbortController)      |
+----------------------------------+--------------------------------+
                                   | HTTP/JSON (/api/v1/*)
                                   v
+-------------------------------------------------------------------+
|                Express.js REST API (server/src/)                  |
|  Security: Helmet, CORS, Rate Limiter, NoSQL Input Sanitizer      |
|  Routing:  routes/* -> validators/* -> controllers/* -> services/* |
|  Errors:   Centralized Error Middleware + OpenAPI Swagger UI      |
+----------------------------------+--------------------------------+
                                   | Mongoose ODM (ACID Sessions)
                                   v
+-------------------------------------------------------------------+
|                        MongoDB Database                           |
|  Collections: products | categories | suppliers |                 |
|               inventorytransactions | idempotencyrecords          |
+-------------------------------------------------------------------+
```

---

## Database Schema

1. **Products (`products`)**: `name`, `sku` (unique uppercase), `description`, `category` (ObjectId ref), `supplier` (ObjectId ref), `purchasePrice`, `sellingPrice`, `quantity` (non-negative int), `reorderLevel` (non-negative int), `unit`, `imageUrl`, `status` (`active` | `archived`), virtual `stockStatus` (`in-stock` | `low-stock` | `out-of-stock`), `timestamps`.
   - *Indexes*: `sku` (unique), `name`, `category`, `supplier`, `status + quantity`, `createdAt`.
2. **Categories (`categories`)**: `name` (unique), `slug` (unique), `description`, `icon`, `color`, `timestamps`.
3. **Suppliers (`suppliers`)**: `name`, `companyName`, `contactPerson`, `email` (unique), `mobile`, `address`, `city`, `country`, `status` (`active` | `inactive`), `timestamps`.
4. **Inventory Transactions (`inventorytransactions`)**: `reference` (unique), `product` (ObjectId ref), `type` (`STOCK_IN` | `STOCK_OUT`), `quantity`, `previousStock`, `updatedStock`, `unitCost`, `reason`, `notes`, `idempotencyKey` (partial unique), `transactionDate`. Append-only enforced via Mongoose hooks.
   - *Indexes*: `reference` (unique), `product + transactionDate`, `transactionDate`, `type + transactionDate`.
5. **Idempotency Records (`idempotencyrecords`)**: `key` (unique), `method`, `path`, `requestHash`, `statusCode`, `responseBody`, `createdAt` (24h TTL).

---

## Installation & Setup

### Prerequisites
- **Node.js** v18+ (tested on v24.18.0)
- **npm** v9+
- **MongoDB** v6+ / v8+ running locally or MongoDB Atlas

### 1. Clone & Install Dependencies
```bash
cd server
npm install
```

### 2. Environment Variables
Copy `.env.example` to `.env` inside `server/`:
```bash
cp .env.example .env
```
Key variables:
- `PORT=5000`
- `MONGODB_URI=mongodb://127.0.0.1:27017/nexstock` (or replica-set URI `mongodb://127.0.0.1:27017/nexstock?replicaSet=rs0`)
- `MONGODB_REQUIRE_TRANSACTIONS=false` (`true` in production replica-set environments)
- `ALLOW_SEED_RESET=false` (enable only for an explicitly disposable local database)

### 3. MongoDB Replica Set Configuration (Required for Multi-Document ACID Transactions)
MongoDB multi-document transactions (`session.withTransaction()`) require a replica set or `mongos`:

1. Edit `mongod.cfg` (or pass `--replSet rs0` on startup):
   ```yaml
   replication:
     replSetName: "rs0"
   ```
2. Restart MongoDB, then initialize the single-node replica set in `mongosh`:
   ```javascript
   rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] });
   ```
3. Update `MONGODB_URI=mongodb://127.0.0.1:27017/nexstock?replicaSet=rs0` and set `MONGODB_REQUIRE_TRANSACTIONS=true`.

*Note: In standalone local development without `rs0` enabled, NexSTOCK logs a startup notice and automatically uses atomic conditional `findOneAndUpdate` + compensating rollback.*

### 4. Seed the Database
```bash
cd server
npm run seed         # Safe seed (skips if products already exist)
npm run seed:reset   # Resets dev collections and inserts 12 categories, 16 suppliers, 54 products, 154 reconciled transactions
```

### 5. Run the Application
```bash
cd server
npm run dev    # Development server with Nodemon
# or
npm start      # Production-style Node server
```
Open **`http://localhost:5000`** in your browser.

---

## API Documentation & Postman

- **Swagger UI**: `http://localhost:5000/api/v1/docs`
- **OpenAPI JSON**: `http://localhost:5000/api/v1/docs.json`
- **In-App Explorer**: `http://localhost:5000/api-docs`
- **Postman Collection**: Import `postman/NexSTOCK.postman_collection.json` and `postman/NexSTOCK.postman_environment.json`.
- **Detailed Reference**: See [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md) and [`docs/REST_API_CONCEPTS.md`](docs/REST_API_CONCEPTS.md).

---

## Automated Testing & Linting

```bash
cd server
npm test             # Runs Jest + Supertest + JSDOM suite against isolated MongoDB replica set
npm run test:coverage
npm run test:unit    # Frontend and test-safety checks; no MongoDB required
npm run lint         # ESLint check across backend & frontend ES modules
```

Integration tests require an isolated local MongoDB replica set. Set `MONGOD_BIN` to a local executable path if `mongod` is not on PATH, or provide an explicit `MONGODB_TEST_URI` pointing to a separate local `nexstock_test` database on a running replica set. The tests clear collections, so never use a development or production database.

See [`TEST_REPORT.md`](TEST_REPORT.md) for historical execution results.

---

## Interface Views

- **Dashboard (`/dashboard`)**: 8 live KPI cards, 5 Chart.js visualizations, recent ledger, and low-stock watchlist.
- **Products (`/products`)**: Debounced search, multi-filter toolbar, server pagination, adaptive mobile cards, and CRUD modals/forms.
- **Stock In / Stock Out (`/stock-in`, `/stock-out`)**: Live projected stock calculator, idempotent submission, and audit receipt.
- **Reports (`/reports`)**: 7 dynamic report types, printable layout, and sanitized CSV download.

---

## Known Limitations

- **Authentication (local mode)**: Intentionally omitted per Task 5 scope in the local/coursework workflow; that mode is a local/educational demonstration and must not be exposed to the public internet. The optional hosted pilot described below is separate: it requires the production guard, owner sign-in and an isolated database, and is a private single-owner pilot rather than a multi-tenant product with RBAC.
- **Standalone MongoDB**: If local MongoDB runs without `--replSet`, `/api/v1/health` reports `transactionsSupported: false` and atomic conditional fallback is used instead of multi-document ACID sessions.

---

## Task 5 Requirement Mapping

| Requirement | Implementation |
| :--- | :--- |
| RESTful API (`/api/v1`) & CRUD | `server/src/routes/*`, `controllers/*`, `services/*` |
| MongoDB & Mongoose Integration | `server/src/models/*`, `server/src/config/db.js` |
| Vanilla ES6+ & Fetch API Client | `client/js/services/api.js` + domain services |
| Dynamic DOM Updates & 15 SPA Pages | `client/js/router.js`, `client/js/pages/*` |
| Server-Side Search, Filter, Sort, Pagination | `productService.js`, `transactionService.js`, `pagination.js` |
| Stock Concurrency, Rollback & Idempotency | `transactionService.js`, `middleware/idempotency.js` |
| Validation & Centralized Error Handling | `validators/*`, `middleware/validate.js`, `middleware/errorHandler.js` |
| Swagger, Postman, Seed & Automated Tests | `docs/openapi.js`, `postman/*`, `scripts/seed.js`, `tests/*` |

## Hosted single-owner pilot (optional)

The coursework workflow remains local and unauthenticated; **do not expose local/development mode to the public internet**. A hosted deployment must use the dedicated production guard. This is a private, single-owner pilot, not a multi-tenant inventory product.

Create a new isolated Atlas M0 project/cluster and a database user with only `readWrite` on the database `nexstock_pilot`. Restrict Atlas access to the actual Render service's outbound IP ranges; never add public `0.0.0.0/0` access. Use a standard authenticated `mongodb+srv://` URI specifying `/nexstock_pilot` and strict TLS. Do not use a shared database or reuse another application's credentials. Do not import real supplier or customer data and do not run the seed script on the hosted pilot.

Create a Render Free web service from the repository root (Node runtime; build `npm ci --prefix server --omit=dev`, start `npm start --prefix server`, health check `/health/ready`, Node 24). Set these in the private Render Environment dashboard:

- `NODE_ENV=production`
- `NEXSTOCK_HOSTED_PILOT=enabled`
- `PILOT_ORIGIN`: exact HTTPS service origin, no trailing slash
- `PILOT_USERNAME`: private owner username
- `PILOT_PASSWORD`: independent randomly generated URL-safe password, at least 32 characters; save in your password manager, never commit/share it
- `MONGODB_URI`: dedicated authenticated Atlas URI; never commit it
- `MONGODB_REQUIRE_TRANSACTIONS=true`
- `ALLOW_SEED_RESET=false`

No default production credentials exist. The owner signs in using the browser's HTTP Basic authentication prompt. It is sent only over HTTPS; all pages, docs, API reads and writes require authentication. Writes additionally require the exact same-origin `Origin` header (include it for authorized CLI requests). No cookie or client-side storage is used for the pilot credentials. All responses are no-store and noindex. The sole unauthenticated readiness endpoint reveals only a ready boolean, and the process refuses a non-replica topology. Use synthetic records you create yourself in the private UI. Rotate the password in the private environment dashboard if needed; close the browser session to clear cached Basic authentication.

Render's free compute sleeps and shares included hours; Atlas M0 may pause after inactivity and is suitable for small pilots, not business-critical inventory. Do not activate paid backups, paid networking or upgrades without explicit approval. Verify the actual service URL, readiness, owner sign-in and an isolated stock movement before sharing the pilot privately. For a publicly indexed recruiter portfolio, use a truthful project case study, not the private login or inventory endpoints.

---
Personal project by Surya Sujit Sanapala — [LinkedIn](https://linkedin.com/in/surya-sujit-s-400361381)


## Verified local walkthrough

The following captures were taken from the actual application using a new loopback-only MongoDB replica set and the repository's synthetic seed records (54 products and 154 reconciled inventory transactions). They demonstrate the live REST-backed catalog and transaction audit trail, not a public hosted pilot. The hosted pilot still requires an isolated Atlas database and private configuration.

![Actual local product catalog with fictional stock](docs/media/demo-products.jpg)

![Actual local transaction history with fictional records](docs/media/demo-transactions.jpg)

### Authenticated owner walkthrough (isolated test)

A second walkthrough exercised the actual owner-only HTTPS authentication middleware against a disposable local MongoDB replica set, using the same isolated fixture strategy as the repository's hosted pilot integration tests. A fictional SKU was created and edited, then the real UI posted stock-in and stock-out transactions: **0 → 12 → 9 units**, both with server-confirmed receipts. The audit history retained both movements and the product was reopened from the database. No production credentials, hosted service, or real business data were used.

![New fictional SKU with zero initial stock](docs/media/owner-created-product.jpg)

![Real stock-in and stock-out audit trail for the fictional SKU](docs/media/owner-stock-audit.jpg)

![Persisted final balance of nine units and stock ledger](docs/media/owner-persisted-stock.jpg)
