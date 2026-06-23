# Product Browser Backend

REST API for browsing a large product catalog with stable, cursor-based pagination over PostgreSQL.

## Project Overview

This service exposes a single read endpoint (`GET /products`) backed by ~200k seeded products in Neon PostgreSQL. Pagination uses a composite cursor on `(updatedAt, id)` with snapshot consistency so clients can walk the full catalog without duplicates or gaps when data changes mid-pagination.

Stack: Node.js, Express 5, Prisma, PostgreSQL (Neon).

## Architecture

```mermaid
flowchart LR
    Client -->|HTTP| Express
  Express -->|/health| HealthController
  Express -->|/products| ProductController
  ProductController --> ProductService
  ProductService -->|decode/encode cursor| CursorUtils
  ProductService -->|findMany| Prisma
  Prisma --> PostgreSQL[(Neon PostgreSQL)]
  Express --> ErrorMiddleware
```

Request flow for `GET /products`:

1. Express routes to `productController.getProducts`.
2. `productService` builds a Prisma `where` clause from `snapshotTime`, optional `category`, and optional decoded cursor.
3. Prisma runs `findMany` with `ORDER BY updatedAt DESC, id DESC` and `take = limit`.
4. Response includes products, `nextCursor`, `snapshotTime`, and `queryTimeMs`.

## Database Schema

```prisma
model Product {
  id         Int      @id @default(autoincrement())
  name       String
  category   String
  price      Decimal  @db.Decimal(10, 2)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([updatedAt(sort: Desc), id(sort: Desc)])
  @@map("products")
}
```

Categories in seed data: Electronics, Books, Fashion, Sports, Home, Beauty, Toys, Automotive.

## Why Cursor Pagination

Offset pagination (`LIMIT x OFFSET y`) degrades on large tables: Postgres still has to scan and discard skipped rows. At 200k rows, deep pages get slower and more expensive.

Cursor pagination keys off the last seen `(updatedAt, id)` pair. Each page is an indexed range scan from that position. Cost stays roughly flat regardless of how far into the catalog you are.

Cursors are opaque base64 JSON blobs — clients pass them back unchanged; they are not meant to be constructed manually.

## Why Snapshot Consistency

Without a snapshot, a product updated between page 1 and page 2 can shift sort position and appear twice or disappear from the result set.

`snapshotTime` fixes the visible dataset at a point in time. Every page in a walk uses the same `snapshotTime` (returned on the first response). The query adds `updatedAt <= snapshotTime`, so later writes do not affect in-flight pagination.

Tradeoff: you see a slightly stale view. For a product browser, that is usually acceptable.

## Indexing Strategy

Composite index on `(updatedAt DESC, id DESC)` matches the sort order and cursor predicate:

- First page: index scan from the top of `updatedAt`.
- Subsequent pages: seek to `(updatedAt, id)` from the cursor, then read the next N rows.

A single-column index on `updatedAt` would not be sufficient when many rows share the same timestamp — `id` breaks ties deterministically.

Category filtering adds a filter on `category`. There is no dedicated category index today; at current scale the planner can still use the composite index and filter, but a `(category, updatedAt, id)` index would help if category-filtered queries become hot.

## API Endpoints

### `GET /health`

Liveness check.

**Response `200`**

```json
{
  "status": "ok",
  "timestamp": "2026-06-23T12:00:00.000Z"
}
```

### `GET /products`

List products with cursor pagination.

| Query param     | Required | Default | Description                                      |
|-----------------|----------|---------|--------------------------------------------------|
| `limit`         | no       | `20`    | Page size. Clamped to 1–100.                     |
| `cursor`        | no       | —       | Opaque cursor from previous response `nextCursor` |
| `snapshotTime`  | no       | now     | ISO timestamp; reuse across pages for consistency |
| `category`      | no       | —       | Filter by exact category name                    |

**Response `200`**

```json
{
  "products": [
    {
      "id": 1,
      "name": "Premium Keyboard",
      "category": "Electronics",
      "price": "49.99",
      "createdAt": "2026-01-15T10:00:00.000Z",
      "updatedAt": "2026-06-20T08:30:00.000Z"
    }
  ],
  "nextCursor": "eyJpZCI6MSwidXBkYXRlZEF0IjoiMjAyNi0wNi0yMFQwODozMDowMC4wMDBaIn0=",
  "snapshotTime": "2026-06-23T12:00:00.000Z",
  "queryTimeMs": 12
}
```

`nextCursor` is `null` on the last page. `queryTimeMs` is database execution time only (Prisma `findMany`).

**Response `400`** — invalid cursor

```json
{
  "message": "Invalid cursor"
}
```

**Response `500`** — unexpected server error

```json
{
  "message": "Internal Server Error"
}
```

## Example Requests

First page, default limit:

```bash
curl "http://localhost:5000/products"
```

First page, custom limit:

```bash
curl "http://localhost:5000/products?limit=50"
```

Next page (use values from prior response):

```bash
curl "http://localhost:5000/products?limit=50&cursor=eyJpZCI6...&snapshotTime=2026-06-23T12:00:00.000Z"
```

Filter by category:

```bash
curl "http://localhost:5000/products?category=Electronics&limit=20"
```

Health check:

```bash
curl "http://localhost:5000/health"
```

## Local Setup

**Prerequisites:** Node.js 18+, a Neon (or local) PostgreSQL database.

1. Clone the repo and install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` in the project root:

   ```env
   DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
   ```

3. Push schema and generate the Prisma client:

   ```bash
   npx prisma db push
   ```

4. Seed the database (~200k products; takes a few minutes):

   ```bash
   npm run seed
   ```

5. Start the server:

   ```bash
   npm run dev
   ```

   Server listens on port `5000` unless `PORT` is set.

## Deployment

Typical flow for Neon + a Node host (Railway, Render, Fly.io, etc.):

1. Create a Neon project and copy the connection string.
2. Set `DATABASE_URL` and `PORT` in the host environment.
3. Run migrations/schema sync and seed once (from CI or a one-off job):

   ```bash
   npx prisma db push
   npm run seed
   ```

4. Start with `npm start` (`node src/server.js`).

5. Point your load balancer or platform health check at `GET /health`.

No Docker or Redis required for this service as designed.

## Tradeoffs and Future Improvements

| Area | Current choice | Possible next step |
|------|----------------|-------------------|
| Pagination | Cursor on `(updatedAt, id)` | Keep; offset pagination not suitable at this scale |
| Consistency | `snapshotTime` snapshot | Good for read-heavy browsing; not for real-time inventory |
| Category filter | Equality match, no category index | Add composite index if filtered queries dominate |
| Auth | None | Add only when product data or write paths need protection |
| Caching | None | Response caching only if read patterns justify it |
| Observability | `queryTimeMs` per request | Structured logging, APM, or metrics export in production |
| Testing | Manual guide in `docs/testing.md` | Automated integration tests against a test DB |

See `review.md` for a focused code review and `docs/testing.md` for manual test scenarios.
