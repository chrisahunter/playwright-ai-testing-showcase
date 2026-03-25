# Module 1: Setup & First Test

Welcome to the first module of the **Playwright + AI Testing Showcase** (TypeScript edition). This module gets you off the ground with Playwright's core concepts and teaches you how to write your very first tests.

---

## What You'll Learn

- How Playwright launches and controls a browser
- How to navigate pages and assert on their content
- How to interact with forms (fill, click, submit)
- How to handle failed authentication scenarios
- How to take screenshots programmatically
- How to verify responsive layout by changing the viewport
- How to test keyboard navigation
- How to measure page load performance
- How to test REST API endpoints directly from Playwright

By the end of this module you will be comfortable writing standalone tests that cover the full lifecycle of a simple web interaction.

---

## Files in This Module

| File | Purpose |
|------|---------|
| `first-test.spec.ts` | Eight fundamental Playwright tests covering the login page and basic browser interactions |
| `selectors-guide.spec.ts` | Six tests illustrating every major selector strategy — and when to prefer each one |

---

## Prerequisites

1. **Node.js ≥ 18** installed (`node -v`)
2. **Playwright installed** in the project root:
   ```bash
   npm init playwright@latest
   # or, if package.json already exists:
   npm install -D @playwright/test
   npx playwright install
   ```
3. **Demo app running** on `http://localhost:3000`:
   ```bash
   cd demo-app && npm start
   ```
4. A `playwright.config.ts` at the project root (see the root-level README for the recommended configuration).

---

## Running the Tests

```bash
# Run all tests in this module
npx playwright test modules/01-setup-and-first-test/

# Run a single file
npx playwright test modules/01-setup-and-first-test/first-test.spec.ts

# Run in headed mode (watch the browser)
npx playwright test modules/01-setup-and-first-test/ --headed

# Run in UI mode (interactive debugger)
npx playwright test modules/01-setup-and-first-test/ --ui
```

---

## Key Concepts Introduced

### The `test` and `expect` API
Playwright uses `test()` to define a test and `expect()` to assert. The `page` fixture is automatically injected — no setup required.

### Locators vs. `$` / `querySelector`
Playwright's `Locator` API is **lazy and retrying**. It waits for elements to appear before interacting, making tests far less flaky than raw DOM queries.

### Assertions auto-wait
`await expect(locator).toBeVisible()` retries until the assertion passes (up to the configured timeout). This eliminates most explicit `waitFor` calls.

---

## Recommended Reading

- [Playwright Getting Started](https://playwright.dev/docs/intro)
- [Writing Tests](https://playwright.dev/docs/writing-tests)
- [Locators](https://playwright.dev/docs/locators)
- [Assertions](https://playwright.dev/docs/test-assertions)
