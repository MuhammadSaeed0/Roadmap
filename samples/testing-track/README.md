# Testing track: TDD, WebApplicationFactory and Playwright

The runnable sample for three Phase 10 topics and for the testing stages of Projects 2 and 3:

| Topic | Page | Code | The production mistake it prevents |
|---|---|---|---|
| Test-driven development | `/topics/test-tdd` | `Checkout/`, `Checkout.Tests/` | A rule nobody checked: the discount at exactly 1000 |
| API tests with WebApplicationFactory | `/topics/test-webapplicationfactory` | `Orders.Api/`, `Orders.Api.Tests/` | Tests on the EF Core in-memory provider, which accepts a duplicate the real database refuses |
| End-to-end tests with Playwright | `/topics/test-playwright-e2e` | `e2e/` | A renamed field that breaks saving while every other test passes |

It is separate from the DevPath API and is never deployed. CI runs all three on every push.

## The parts

- `Checkout` is a price calculator built test first, in three red-green-refactor cycles. The lessons show the failing
  output of each red step.
- `Orders.Api` is a minimal API with a SQLite database, a unique `Reference` index (a duplicate returns 409), a
  `TimeProvider` clock and a small page in `wwwroot/index.html`.
- `Orders.Api.Tests` starts the real API with `WebApplicationFactory<Program>`. Every test class gets its own SQLite
  file in the temp folder and a fixed clock, and writes are checked with a fresh `DbContext`.
- `e2e` holds three Playwright tests for the page, written against a page object (`pages/orders-page.ts`). `playwright.config.ts` starts the API on port 5199 with its own
  database, runs headless, gives each action 5 seconds and keeps a trace when a test fails.

## Run it

```bash
cd samples/testing-track
dotnet test TestingTrack.slnx

cd e2e
npm ci
npx playwright install chromium
npx playwright test
```

To see how a broken selector fails, change `getByLabel('Customer')` to `getByLabel('Customer name')` in the page object
`e2e/pages/orders-page.ts` and run the tests again: the test stops after 5 seconds, names the locator, points at the
page object line and the test that called it, and saves a trace under `test-results`. Open it with `npx playwright show-trace <path to trace.zip>`.

To run the API tests against SQL Server instead of SQLite, start a container with Testcontainers (`MsSqlBuilder`) and
pass its connection string to `OrdersApiFactory`; this needs Docker.
