# Inventory API: uploads, background jobs, caching and email

The runnable sample for four Phase 4 topics and for stage 5 of Project 2 (Inventory API):

| Topic | Page | Code | The production mistake it prevents |
|---|---|---|---|
| File uploads | `/topics/api-file-uploads` | `Features/Uploads.cs` | Unbounded uploads: no size limit, the client's file name on disk |
| Background jobs | `/topics/api-background-jobs` | `Features/Email.cs`, `Features/Cleanup.cs` | Sync-over-async: `.Result` and `.Wait()` in a job, or work done inside the request |
| Caching | `/topics/api-caching` | `Features/Stock.cs` | An unbounded cache: keys from user input, no expiry, no eviction |
| Sending email | `/topics/api-email-sending` | `Features/Email.cs` | Secrets in code: an API key in a file that gets committed |

It is separate from the DevPath API and is never deployed. A lock-guarded list stands in for the database
(`Models/Inventory.cs`), so the sample runs with nothing installed.

## What each endpoint shows

| Endpoint | Sign-in | What happens |
|---|---|---|
| `GET /api/products` | No | Output-cached for a minute with the tag `products`; a stock change evicts it |
| `PUT /api/products/{id}/stock` | Yes | Sets the stock. Crossing below the reorder level writes an outbox email in the same write; the request never sends it |
| `GET /api/reports/low-stock?threshold=10` | No | HybridCache key `report:low-stock:v1:{threshold}`, tag `reports`; threshold 1–1000 or 400 |
| `POST /api/products/{id}/image` | Yes | PNG or JPEG only, decided by the first bytes; 2 MB or 413; stored under a new GUID name outside `wwwroot` |
| `GET /api/products/{id}/image` | Yes | Served by the endpoint with `X-Content-Type-Options: nosniff` |

Two `BackgroundService` loops run beside the API:

- `OutboxSender` sends pending emails every 5 seconds. A failure is retried after 1, 2 and 4 minutes, then marked failed.
- `NightlyCleanup` deletes stored images that no product uses and that are older than a day. Running it twice deletes nothing the second time.

## Run it

```bash
cd samples/real-app-features/Inventory.Api
dotnet run
```

The API listens on http://localhost:5090. Sign-in is a demo header, `X-Demo-User: <any name>`, so the sample stays about
its four topics; samples/minimal-api shows real JWT sign-in.

```bash
curl http://localhost:5090/api/reports/low-stock?threshold=10
curl -X PUT http://localhost:5090/api/products/1/stock -H "X-Demo-User: sara" -H "Content-Type: application/json" -d "{\"stock\":2}"
curl -X POST http://localhost:5090/api/products/1/image -H "X-Demo-User: sara" -F "file=@photo.png"
```

After the `PUT`, the console shows `Email to purchasing@shop.example: Low stock: Keyboard` within 5 seconds.

## Email settings and the API key

In Development, `Email:Provider` is `Log`: emails go to the console and nothing leaves the machine.
To send through a provider's HTTP API, keep the key out of every file:

```bash
dotnet user-secrets init
dotnet user-secrets set "Email:ApiKey" "<your key>"
dotnet run --Email:Provider=Api --Email:ApiUrl=https://api.your-provider.example/send
```

In production set the environment variable `Email__ApiKey`. With `Provider=Api` and no key, the app refuses to start
(`ValidateOnStart`) instead of failing on the first email.

## Redis

Without a connection string, HybridCache keeps entries in memory. To share them between servers:

```bash
docker run -d -p 6379:6379 redis
dotnet run --ConnectionStrings:Redis=localhost:6379
```

## Tests

```bash
dotnet test samples/real-app-features/RealAppFeatures.slnx
```

- `UploadTests`: 401 without sign-in, a real PNG stored under a new name and served back, 413 over 2 MB, 400 for a renamed text file, an SVG or a JPEG named `.png`.
- `EmailTests`: the request writes the outbox row and sends nothing, the alert is not repeated, retries after 1, 2 and 4 minutes, HTML-encoded values, and startup fails without the key.
- `CacheTests`: the report is built once, 20 concurrent misses build it once, a stock change rebuilds it, and the product list shows the new stock.
- `CleanupTests`: only old files no product uses are deleted, and a second run deletes nothing.
