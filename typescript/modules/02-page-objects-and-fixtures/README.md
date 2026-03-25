# Module 2: Page Objects & Custom Fixtures

This module introduces two of the most important architectural patterns in Playwright test suites: the **Page Object Model (POM)** and **custom fixtures**.

---

## What You'll Learn

- Why raw locator calls in test files are a maintenance problem
- How to build a Page Object class that encapsulates all selectors and interactions for a page
- How Playwright fixtures replace `beforeEach`/`afterEach` blocks with composable, typed dependency injection
- How to reuse authentication state across tests without repeating the login flow
- How to compose fixtures together (e.g., an authenticated page + a dashboard page object)

---

## The Page Object Model

### The Problem

Without page objects, every test file contains raw locator calls:

```typescript
// ❌ Without page objects
test('create a task', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('username-input').fill('user');
  await page.getByTestId('password-input').fill('user123');
  await page.getByTestId('login-button').click();
  await page.getByTestId('create-task-button').click();
  await page.getByTestId('task-title-input').fill('My Task');
  await page.getByTestId('submit-task-button').click();
  await expect(page.getByTestId('task-list')).toContainText('My Task');
});
```

When `create-task-button` is renamed to `new-task-btn`, you must find and update every test.

### The Solution

```typescript
// ✅ With page objects
test('create a task', async ({ loginPage, dashboardPage }) => {
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard('user', 'user123');
  await dashboardPage.createTask('My Task');
  expect(await dashboardPage.getTaskCount()).toBeGreaterThan(0);
});
```

Selector changes are fixed in **one file** — the page object — rather than across dozens of tests.

### Page Object Principles

1. **One class per page / major feature area** — keeps files focused
2. **Locators as properties** — defined in the constructor, not inline in methods
3. **Methods describe user intent** — `loginAndExpectDashboard()`, not `clickButtonWithIdLoginBtn()`
4. **No assertions in page objects** (optional rule) — keeps PO reusable across different expected outcomes
5. **Return values, not assertions** — let the test decide what to assert

---

## Custom Fixtures

Playwright's fixture system is built on dependency injection. Instead of:

```typescript
// ❌ Repeated beforeEach
beforeEach(async ({ page }) => {
  loginPage = new LoginPage(page);
  dashboardPage = new DashboardPage(page);
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard('user', 'user123');
});
```

You declare a fixture once and every test that needs it receives it automatically:

```typescript
// ✅ Fixture
export const test = base.extend({
  authenticatedPage: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: '.auth/user.json' });
    const page = await context.newPage();
    await page.goto('/dashboard');
    await use(page);
    await context.close(); // always runs, even if test fails
  },
});
```

### Fixture Scopes

| Scope | Lifetime | Use for |
|-------|----------|---------|
| `"test"` (default) | Per test | Page objects, fresh browser contexts |
| `"worker"` | Per worker process | Expensive shared resources (DB connections) |

---

## Files in This Module

| File | Purpose |
|------|---------|
| `../../pages/login.page.ts` | Page object for the login page |
| `../../pages/dashboard.page.ts` | Page object for the dashboard |
| `../../pages/profile.page.ts` | Page object for the user profile |
| `../../pages/admin.page.ts` | Page object for the admin panel |
| `../../pages/settings.page.ts` | Page object for settings |
| `../../pages/index.ts` | Barrel export of all page objects |
| `../../fixtures/test-fixtures.ts` | Custom fixtures (page objects + auth + API context) |
| `../../fixtures/auth.fixture.ts` | Global setup: saves authentication state to `.auth/*.json` |
| `page-objects.spec.ts` | Ten tests demonstrating page objects in action |
| `fixtures-demo.spec.ts` | Eight tests demonstrating custom fixture patterns |

---

## Running the Tests

```bash
# Run all tests in this module
npx playwright test modules/02-page-objects-and-fixtures/

# Run the global setup first (creates .auth/*.json)
npx playwright test --project=setup

# Run with UI mode
npx playwright test modules/02-page-objects-and-fixtures/ --ui
```

---

## Recommended Reading

- [Playwright Page Object Models](https://playwright.dev/docs/pom)
- [Playwright Fixtures](https://playwright.dev/docs/test-fixtures)
- [Authentication](https://playwright.dev/docs/auth)
- [Test Configuration](https://playwright.dev/docs/test-configuration)
