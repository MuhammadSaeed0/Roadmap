# Products API: controller vs minimal endpoints, documented with Swagger

The runnable sample for two Phase 4 topics, **Minimal APIs** (`/topics/api-minimal-apis`) and
**API documentation with OpenAPI and Swagger** (`/topics/api-openapi-swagger`).
It is separate from the DevPath API and is never deployed.

The same products API is written twice and both versions share one in-memory list:

| | Controller | Minimal endpoints |
|---|---|---|
| File | `Controllers/ProductsController.cs` | `Endpoints/ProductEndpoints.cs` |
| Prefix | `/api/products` | `/minimal/products` |
| Validation | `[ApiController]` checks data annotations | `ValidationFilter<T>` endpoint filter |
| Logging | (none) | `LoggingFilter` on the route group |
| Results | `ActionResult<T>`, `NotFound()` | `Results<Ok<T>, NotFound>`, `TypedResults` |

## Run it

```bash
cd samples/minimal-api/Products.Api
dotnet run
```

Open http://localhost:5080/swagger. To try a write:

1. Call `POST /api/auth/token` with `{ "userName": "sara" }` and copy `accessToken`.
2. Press **Authorize**, paste the token and press **Authorize** again.
3. `POST /minimal/products` now returns 201; without the token it returns 401.

Swagger UI, `swagger.json` and the demo token endpoint exist only in Development.
In Production they return 404. Production needs a real signing key:

```bash
ASPNETCORE_ENVIRONMENT=Production Jwt__Key="<32+ random characters>" dotnet run --no-launch-profile
```

## Tests

```bash
dotnet test samples/minimal-api/MinimalApiSample.slnx
```

- `SameResponsesTests` sends the same 14 requests to both prefixes and checks the status codes, bodies and `Location` headers match.
- `SwaggerTests` checks the document lists every endpoint with a summary, a tag, the XML examples and the Bearer scheme, and that Swagger is 404 in Production.
