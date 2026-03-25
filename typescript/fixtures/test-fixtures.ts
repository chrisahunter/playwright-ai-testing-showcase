/**
 * test-fixtures.ts — Custom Playwright Fixtures
 *
 * Fixtures are Playwright's dependency-injection system.
 * They replace `beforeEach` blocks and make test setup:
 *   • Reusable across files without copy-paste
 *   • Automatically torn down after each test (even on failure)
 *   • Composable — fixtures can depend on other fixtures
 *   • Typed — TypeScript knows exactly what each fixture provides
 *
 * Usage:
 *   import { test, expect } from '../fixtures/test-fixtures';
 *
 *   test('my test', async ({ dashboardPage, authenticatedPage }) => {
 *     // dashboardPage is already initialised; authenticatedPage is logged in
 *   });
 *
 * Fixture scopes:
 *   "test"   — Created fresh for each test (default; safest for isolation)
 *   "worker" — Shared across all tests in the same worker process (faster)
 *
 * We use "test" scope for everything here to guarantee test isolation.
 * For heavy setup (e.g., browser login), use storageState instead.
 */

import {
  test as base,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { LoginPage } from "../pages/login.page";
import { DashboardPage } from "../pages/dashboard.page";
import { ProfilePage } from "../pages/profile.page";
import { AdminPage } from "../pages/admin.page";
import { SettingsPage } from "../pages/settings.page";
import { USER_AUTH_FILE, ADMIN_AUTH_FILE } from "./auth.fixture";

// ─── Type declarations for custom fixtures ─────────────────────────────────

type PageObjects = {
  /** Pre-constructed LoginPage scoped to the current test's `page` */
  loginPage: LoginPage;
  /** Pre-constructed DashboardPage scoped to the current test's `page` */
  dashboardPage: DashboardPage;
  /** Pre-constructed ProfilePage scoped to the current test's `page` */
  profilePage: ProfilePage;
  /** Pre-constructed AdminPage scoped to the current test's `page` */
  adminPage: AdminPage;
  /** Pre-constructed SettingsPage scoped to the current test's `page` */
  settingsPage: SettingsPage;
};

type AuthFixtures = {
  /**
   * A Page that is already logged in as the "user" account.
   * Uses storageState to avoid a real login round-trip.
   * The browser starts at /dashboard.
   */
  authenticatedPage: Page;
  /**
   * A Page that is already logged in as the "admin" account.
   * The browser starts at /dashboard.
   */
  adminAuthenticatedPage: Page;
};

type ApiFixtures = {
  /**
   * An APIRequestContext pre-configured with the app's base URL.
   * Use this to make HTTP requests in tests without a browser.
   */
  apiContext: APIRequestContext;
};

// Merge all fixture types
type AllFixtures = PageObjects & AuthFixtures & ApiFixtures;

// ─── Extended test with custom fixtures ────────────────────────────────────

export const test = base.extend<AllFixtures>({
  // ── Page-object fixtures ──────────────────────────────────────────────────

  loginPage: async ({ page }, use) => {
    // Fixtures follow the use() pattern: setup → use() → teardown.
    // Code before use() is "beforeEach"; code after use() is "afterEach".
    const loginPage = new LoginPage(page);
    await use(loginPage);
    // No explicit teardown needed; the page is closed by the test runner.
  },

  dashboardPage: async ({ page }, use) => {
    const dashboardPage = new DashboardPage(page);
    await use(dashboardPage);
  },

  profilePage: async ({ page }, use) => {
    const profilePage = new ProfilePage(page);
    await use(profilePage);
  },

  adminPage: async ({ page }, use) => {
    const adminPage = new AdminPage(page);
    await use(adminPage);
  },

  settingsPage: async ({ page }, use) => {
    const settingsPage = new SettingsPage(page);
    await use(settingsPage);
  },

  // ── Authenticated page fixtures ───────────────────────────────────────────

  authenticatedPage: async ({ browser }, use) => {
    /**
     * Create a new browser context with the saved "user" storage state.
     * This restores cookies/localStorage set during global setup, so the
     * server recognises the user as authenticated without a fresh login.
     *
     * WHY use a new context instead of the default `page` fixture?
     * The default page fixture uses the test-level context which may not
     * have storage state applied. By creating our own context we fully
     * control its configuration.
     */
    const context = await browser.newContext({
      storageState: USER_AUTH_FILE,
    });
    const page = await context.newPage();
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/);

    await use(page);

    // Teardown: close context (and all its pages) after the test
    await context.close();
  },

  adminAuthenticatedPage: async ({ browser }, use) => {
    /** Same as authenticatedPage but uses the "admin" storage state */
    const context = await browser.newContext({
      storageState: ADMIN_AUTH_FILE,
    });
    const page = await context.newPage();
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/);

    await use(page);

    await context.close();
  },

  // ── API context fixture ───────────────────────────────────────────────────

  apiContext: async ({ playwright }, use) => {
    /**
     * A standalone HTTP client that is NOT tied to any browser page.
     * Ideal for:
     *   • Seeding test data before a UI test
     *   • Verifying state after a UI test without navigating
     *   • Pure API tests where a browser adds unnecessary overhead
     *
     * `playwright.request.newContext` creates an isolated context with
     * its own cookie jar and session, separate from any browser context.
     */
    const apiContext = await playwright.request.newContext({
      baseURL: process.env.BASE_URL ?? "http://localhost:3000",
      extraHTTPHeaders: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });

    await use(apiContext);

    // Dispose the context to free underlying resources
    await apiContext.dispose();
  },
});

// Re-export `expect` so test files can import everything from one place
export { expect };
