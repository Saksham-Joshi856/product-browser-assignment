# Code Review

Review of the product browser backend after production-readiness changes. Focus: performance, maintainability, security. No rewrites of working pagination or snapshot logic.

## Performance

**Strengths**

- Composite index `(updatedAt DESC, id DESC)` aligns with `ORDER BY` and cursor predicates. This is the right index for this access pattern.
- Cursor pagination avoids `OFFSET` cost on 200k rows.
- `take` (limit) caps row fetch size; default 20 is reasonable for API payloads.

**Suggestions**

1. **Category-filtered queries** — Filtering on `category` without a supporting index may force more heap filters on large result sets. If category views are common, consider `@@index([category, updatedAt(sort: Desc), id(sort: Desc)])`. Measure with `EXPLAIN ANALYZE` on Neon before adding.

2. **`queryTimeMs` scope** — Currently measures only `findMany`. That is correct per spec. For operational debugging, you may later want total request latency in logs (middleware), separate from DB time in the response.

3. **Prisma connection pooling** — Neon serverless benefits from Prisma's connection pool settings or Neon's pooled connection string (`?pgbouncer=true`). Document which `DATABASE_URL` variant production uses to avoid connection exhaustion under load.

4. **Decimal serialization** — Prisma returns `price` as `Decimal`; JSON responses stringify it. Fine for now. If clients need numeric types, a explicit `Number(price)` in a serializer adds minor CPU per row — only worth it if the client contract requires numbers.

## Maintainability

**Strengths**

- Clear separation: routes → controller → service → Prisma.
- Cursor encode/decode isolated in `utils/cursor.js`.
- Centralized error middleware reduces duplicated try/catch.
- `parseLimit` centralizes clamping rules.

**Suggestions**

1. **Input validation for `snapshotTime`** — Invalid ISO strings become `Invalid Date` in Prisma filters and may yield empty results or driver errors. Returning `400` for malformed `snapshotTime` would make client bugs easier to diagnose. Out of scope for current tasks but low effort.

2. **Async route errors** — Express 5 forwards rejected promises from async handlers. If the project ever downgrades to Express 4, reintroduce `express-async-errors` or wrap handlers with try/catch + `next(err)`.

3. **Automated tests** — `docs/testing.md` covers manual scenarios. A small integration test suite (supertest + test DB) would lock in cursor validation, limit clamping, and snapshot behavior on regressions.

4. **Structured logging** — `console.error` in the error handler is fine for development. Production would benefit from JSON logs with `requestId`, path, and `queryTimeMs` from product responses.

## Security

**Strengths**

- Read-only API surface; no user input written to the database.
- No SQL string concatenation; Prisma parameterizes queries.
- Cursor validation returns `400` instead of leaking stack traces on bad input.
- Generic `500` message hides internal details.

**Suggestions**

1. **Rate limiting** — Public `GET /products` on 200k rows can be abused for scraping or DoS. A reverse proxy or middleware rate limit (per IP) is the usual mitigation. Not required for the current scope.

2. **Query parameter size** — Extremely long `cursor` or `category` strings could add memory pressure. A max length check on `cursor` (e.g. 1–2 KB) before decode is cheap hardening.

3. **CORS** — `cors()` is wide open. Restrict `origin` in production if only known frontends should call the API.

4. **Environment secrets** — Ensure `.env` is gitignored and `DATABASE_URL` is only in host secrets. No credentials in README or logs.

5. **Dependency hygiene** — Run `npm audit` periodically; Prisma and Express should stay on supported versions.

## Summary

The core pagination and indexing design is sound for the stated scale. The production-readiness pass (cursor validation, limits, health check, timing, error middleware) addresses the main operational gaps without architectural churn. Highest-value follow-ups: category index if filtered traffic grows, `snapshotTime` validation, and integration tests.
