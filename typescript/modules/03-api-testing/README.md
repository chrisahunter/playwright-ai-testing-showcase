# Module 3: API Testing

This module teaches you how to test REST APIs and intercept browser network traffic — two capabilities that set Playwright apart from browser-only testing tools.

---

## What You'll Learn

- How to use Playwright's `APIRequestContext` for fast, headless HTTP testing
- How to write CRUD test flows against a REST API
- How to use `page.route()` to intercept and mock API responses
- How to test error states and loading states by faking API responses
- How to record real network traffic and replay it later (HAR approach)
- How to wait for specific network calls before asserting
- How to capture and validate all requests made during a user action
- How to assert on request payloads and response headers

---

## API Testing vs. Traditional Tools (Postman, curl)

| Feature | Playwright | Postman / curl |
|---------|-----------|----------------|
| Runs in CI alongside UI tests | ✅ Yes | Requires separate pipeline |
| Can share auth fixtures with UI tests | ✅ Yes | No |
| Can test API → UI round-trips | ✅ Yes | No |
| Supports request/response assertions | ✅ Yes | ✅ Yes |
| Mock/intercept responses | ✅ Yes (in browser context) | Limited |
| TypeScript type safety | ✅ Yes | Partial |
| Response time assertions | ✅ Yes | Partial |

**When to use Playwright for API tests:**
- You want to share authentication logic with your UI tests
- You need to test an API call and immediately verify its effect in the UI
- You want to mock an API to test error / loading states in the browser

**When to use a dedicated API tool instead:**
- You need contract testing (Pact, OpenAPI validators)
- You need load/stress testing
- You need to test authentication flows across many credential combinations

---

## Key Concepts

### `request` fixture
Playwright's built-in `request` fixture provides an `APIRequestContext`. Unlike `page`, there is no browser — just HTTP. It is fast and lightweight.

```typescript
test('health check', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
});
```

### `page.route()`
Intercept and control any network request the browser makes:

```typescript
// Return a custom response instead of hitting the real server
await page.route('/api/tasks', (route) => {
  route.fulfill({ status: 200, json: [] });
});
```

### `page.waitForResponse()`
Wait for a specific request to complete before asserting:

```typescript
const [response] = await Promise.all([
  page.waitForResponse('/api/tasks'),
  page.getByTestId('search-input').fill('hello'),
]);
expect(response.status()).toBe(200);
```

---

## Files in This Module

| File | Purpose |
|------|---------|
| `api-crud.spec.ts` | ~10 tests covering CRUD operations, auth, filters, and response time |
| `api-mocking.spec.ts` | ~8 tests using `page.route()` to mock, error, and delay responses |
| `network-interception.spec.ts` | ~6 tests monitoring network traffic, payloads, and headers |

---

## Running the Tests

```bash
# Run all API tests
npx playwright test modules/03-api-testing/

# Run with verbose output (see request/response details)
npx playwright test modules/03-api-testing/ --reporter=list

# Run a specific file
npx playwright test modules/03-api-testing/api-crud.spec.ts
```

---

## Recommended Reading

- [Playwright API Testing](https://playwright.dev/docs/api-testing)
- [Network Interception](https://playwright.dev/docs/network)
- [page.route()](https://playwright.dev/docs/api/class-page#page-route)
- [page.waitForResponse()](https://playwright.dev/docs/api/class-page#page-wait-for-response)
