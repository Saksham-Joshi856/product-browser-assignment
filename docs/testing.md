# Testing Guide

Manual test scenarios for the Product Browser API. Assumes the server is running locally on port 5000 with seeded data.

Base URL: `http://localhost:5000`

## Testing First Page

Request the first page with default limit (20):

```bash
curl -s "http://localhost:5000/products" | jq '{count: (.products | length), nextCursor, snapshotTime, queryTimeMs}'
```

**Expect:**

- HTTP `200`
- `products` array length ≤ 20
- `nextCursor` is a non-null base64 string (unless the table has fewer than 20 rows)
- `snapshotTime` is an ISO timestamp
- `queryTimeMs` is a non-negative integer

Custom limit:

```bash
curl -s "http://localhost:5000/products?limit=50" | jq '.products | length'
```

**Expect:** length ≤ 50.

## Testing Next Page

1. Fetch the first page and save `nextCursor` and `snapshotTime`:

   ```bash
   curl -s "http://localhost:5000/products?limit=5" > page1.json
   ```

2. Request page 2 with the cursor and same snapshot:

   ```bash
   CURSOR=$(jq -r .nextCursor page1.json)
   SNAPSHOT=$(jq -r .snapshotTime page1.json)

   curl -s "http://localhost:5000/products?limit=5&cursor=${CURSOR}&snapshotTime=${SNAPSHOT}" > page2.json
   ```

**Expect:**

- HTTP `200`
- No product `id` appears in both `page1.json` and `page2.json`
- Products on page 2 have `(updatedAt, id)` lexicographically less than the last product on page 1 (descending order)

## Testing Category Filter

```bash
curl -s "http://localhost:5000/products?category=Electronics&limit=10" | jq '.products[].category' | sort -u
```

**Expect:**

- HTTP `200`
- Every product has `category` equal to `"Electronics"`

Compare counts (approximate — depends on seed distribution):

```bash
curl -s "http://localhost:5000/products?category=Books&limit=100" | jq '.products | length'
```

## Testing Invalid Cursor

Malformed / non-base64:

```bash
curl -s -w "\nHTTP %{http_code}\n" "http://localhost:5000/products?cursor=not-valid!!!"
```

Invalid base64 that decodes to non-JSON:

```bash
curl -s -w "\nHTTP %{http_code}\n" "http://localhost:5000/products?cursor=AAAA"
```

Valid base64 but invalid JSON structure (missing fields):

```bash
curl -s -w "\nHTTP %{http_code}\n" "http://localhost:5000/products?cursor=$(echo -n '{}' | base64)"
```

**Expect for all cases:**

- HTTP `400`
- Body: `{"message":"Invalid cursor"}`
- Not HTTP `500`

## Testing Snapshot Consistency

Goal: pages fetched with the same `snapshotTime` should not shift when new data is written (in production, updates happen continuously; for a controlled test you can note IDs from page 1, then paginate with a fixed past `snapshotTime`).

1. Pick a `snapshotTime` from an earlier response (or use a fixed ISO string from when you know the DB state).

   ```bash
   SNAPSHOT="2026-06-23T00:00:00.000Z"
   curl -s "http://localhost:5000/products?limit=5&snapshotTime=${SNAPSHOT}" > snap1.json
   ```

2. Paginate using `nextCursor` and the **same** `snapshotTime`:

   ```bash
   CURSOR=$(jq -r .nextCursor snap1.json)
   curl -s "http://localhost:5000/products?limit=5&cursor=${CURSOR}&snapshotTime=${SNAPSHOT}" > snap2.json
   ```

3. Re-request page 1 with the same `snapshotTime`.

**Expect:**

- Page 1 contents are identical across repeated requests with the same `snapshotTime`
- No duplicate IDs between page 1 and page 2
- All products satisfy `updatedAt <= snapshotTime` (verify in DB or inspect JSON)

Without `snapshotTime` on follow-up requests, the server would assign a new snapshot per request and pagination could drift if rows change between calls.

## Testing Large Dataset Performance

With ~200k seeded rows:

**Shallow page (first page):**

```bash
curl -s "http://localhost:5000/products?limit=100" | jq '{count: (.products | length), queryTimeMs}'
```

**Deep page (simulate many pages — adjust loop count as needed):**

```bash
SNAPSHOT=$(curl -s "http://localhost:5000/products?limit=100" | jq -r .snapshotTime)
CURSOR=""

for i in $(seq 1 100); do
  if [ -z "$CURSOR" ] || [ "$CURSOR" = "null" ]; then
    RESP=$(curl -s "http://localhost:5000/products?limit=100&snapshotTime=${SNAPSHOT}")
  else
    RESP=$(curl -s "http://localhost:5000/products?limit=100&cursor=${CURSOR}&snapshotTime=${SNAPSHOT}")
  fi
  CURSOR=$(echo "$RESP" | jq -r .nextCursor)
  echo "page $i queryTimeMs=$(echo "$RESP" | jq -r .queryTimeMs)"
done
```

**Expect:**

- `queryTimeMs` stays in a reasonable range (exact numbers depend on Neon tier and network latency)
- No timeouts or HTTP 500s
- Cursor pagination does not show the multi-second degradation typical of large `OFFSET` values

**Limit clamping:**

```bash
curl -s "http://localhost:5000/products?limit=500" | jq '.products | length'   # expect 100
curl -s "http://localhost:5000/products?limit=0" | jq '.products | length'    # expect 1
```

## Health Endpoint

```bash
curl -s "http://localhost:5000/health" | jq .
```

**Expect:**

```json
{
  "status": "ok",
  "timestamp": "<current ISO timestamp>"
}
```

## Tools

- [jq](https://jqlang.github.io/jq/) for JSON parsing in shell examples
- On Windows without `jq`, inspect raw JSON or use PowerShell: `Invoke-RestMethod http://localhost:5000/products`
