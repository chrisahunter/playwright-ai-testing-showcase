/**
 * Module 2 — Custom Fixtures Demonstration
 *
 * These eight tests highlight how Playwright fixtures solve common test
 * infrastructure challenges:
 *
 *   1. Skipping login with saved storage state
 *   2. Admin authentication via a separate fixture
 *   3. Seeding data via API context, verifying in UI
 *   4. Automatic fixture teardown (cleanup after test)
 *   5. Storage-state reuse across tests
 *   6. Parallel test execution with independent fixtures
 *   7. Fixture override (custom viewport)
 *   8. Shared state between tests via a worker-scoped fixture
 */

import { test as base, expect } from "@playwright/test";
import { test } from "../../fixtures/test-fixtures";
import { DashboardPage } from "../../pages/dashboard.page";
import { AdminPage } from "../../pages/admin.page";

// ---------------------------------------------------------------------------
// Test 1: authenticatedPage — skip the login round-trip
// ---------------------------------------------------------------------------
test("should skip the login step using the authenticatedPage fixture", async ({
  authenticatedPage,
}) => {
  /**
   * The `authenticatedPage` fixture restores the saved storage state from
   * .auth/user.json and navigates to /dashboard — no credentials are entered,
   * no login request is made.
   *
   * This is ideal for tests that exercise dashboard behaviour and treat
   * authentication as a pre-condition, not the thing being tested.
   */

  // Arrange — authenticatedPage is already on /dashboard (no login needed)
  const dashboard = new DashboardPage(authenticatedPage);

  // Act
  await dashboard.waitForTasksLoaded();

  // Assert — we should see the dashboard heading immediately
  await expect(dashboard.heading).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 2: adminAuthenticatedPage — admin role fixture
// ---------------------------------------------------------------------------
test("should access the admin panel using the adminAuthenticatedPage fixture", async ({
  adminAuthenticatedPage,
}) => {
  /**
   * Two separate storage state files mean we can instantly switch between
   * user and admin roles. No credentials are hardcoded in test files.
   */

  // Arrange — admin is already logged in
  const adminPage = new AdminPage(adminAuthenticatedPage);

  // Act — navigate to the admin panel
  await adminPage.goto();

  // Assert — the admin panel should be fully rendered
  const isVisible = await adminPage.isAdminPanelVisible();
  expect(isVisible).toBe(true);

  // The user list should contain the known seed accounts
  const users = await adminPage.getUserList();
  const usernames = users.map((u) => u.username);
  expect(usernames).toEqual(expect.arrayContaining(["admin", "user", "readonly"]));
});

// ---------------------------------------------------------------------------
// Test 3: apiContext — seed data via API then verify in UI
// ---------------------------------------------------------------------------
test("should seed a task via the API then verify it appears in the UI", async ({
  apiContext,
  authenticatedPage,
}) => {
  /**
   * Pattern: use the API context to create test data (fast, no UI clicks),
   * then use the browser to verify the data renders correctly in the UI.
   *
   * This is faster than creating data through the UI and isolates the
   * "data creation" concern from the "rendering" concern.
   */

  // Arrange — get an auth token for the API requests
  const loginResponse = await apiContext.post("/api/login", {
    data: { username: "user", password: "user123" },
  });
  expect(loginResponse.status()).toBe(200);
  const { token } = await loginResponse.json();

  // Act — seed a task directly via the REST API
  const uniqueTitle = `API-Seeded Task ${Date.now()}`;
  const createResponse = await apiContext.post("/api/tasks", {
    data: { title: uniqueTitle, description: "Seeded by API", priority: "high" },
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(createResponse.status()).toBe(201);

  // Navigate to the dashboard (already authenticated)
  const dashboard = new DashboardPage(authenticatedPage);
  await authenticatedPage.goto("/dashboard");
  await dashboard.waitForTasksLoaded();

  // Assert — the seeded task must appear in the UI
  await expect(dashboard.getTaskByTitle(uniqueTitle)).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 4: Fixture teardown — resources are cleaned up after the test
// ---------------------------------------------------------------------------
test("should clean up created tasks after the test via fixture teardown", async ({
  apiContext,
}) => {
  /**
   * Demonstrates the setup → use → teardown lifecycle.
   *
   * In fixtures/test-fixtures.ts the apiContext fixture calls
   * `apiContext.dispose()` after `use()` — that's the teardown.
   *
   * Here we show the same pattern inline with a local fixture to be explicit
   * about when teardown runs.
   */

  // Arrange — authenticate
  const loginResponse = await apiContext.post("/api/login", {
    data: { username: "admin", password: "admin123" },
  });
  const { token } = await loginResponse.json();

  // Act — create a task and record its ID for cleanup
  const taskTitle = `Teardown Test ${Date.now()}`;
  const createResponse = await apiContext.post("/api/tasks", {
    data: { title: taskTitle, priority: "low" },
    headers: { Authorization: `Bearer ${token}` },
  });
  const { id: taskId } = await createResponse.json();

  // Assert — task was created successfully
  expect(createResponse.status()).toBe(201);
  expect(taskId).toBeDefined();

  // Teardown — delete the task so subsequent test runs start clean
  // In a real fixture this would be in the code AFTER `use()`.
  const deleteResponse = await apiContext.delete(`/api/tasks/${taskId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(deleteResponse.status()).toBe(200);
});

// ---------------------------------------------------------------------------
// Test 5: Storage state reuse — multiple tests, one login
// ---------------------------------------------------------------------------
test("should demonstrate that storageState is reused across tests in the same worker", async ({
  authenticatedPage,
}) => {
  /**
   * When multiple tests in the same file use `authenticatedPage`, Playwright
   * creates a new context per test but restores the SAME storage state file
   * (.auth/user.json). The login HTTP request is made exactly once (during
   * global setup), not once per test.
   *
   * Run this file with --reporter=list and observe there are no login
   * requests in the network log for the test-level contexts.
   */

  // Verify the page is authenticated without having explicitly logged in
  const cookies = await authenticatedPage.context().cookies();
  const authCookie = cookies.find((c) => c.name === "auth_token");
  expect(authCookie).toBeDefined();
  expect(authCookie?.value).not.toBe("");
});

// ---------------------------------------------------------------------------
// Test 6: Parallel test execution — fixtures are independent per test
// ---------------------------------------------------------------------------

// These two tests run concurrently on different workers.
// Each has its OWN browser context, storage state restoration, and page —
// they cannot interfere with each other.

test("should run in parallel — test A creates its own task", async ({
  authenticatedPage,
}) => {
  const dashboard = new DashboardPage(authenticatedPage);
  await dashboard.waitForTasksLoaded();
  const taskTitle = `Parallel-A ${Date.now()}`;
  await dashboard.createTask(taskTitle);
  await expect(dashboard.getTaskByTitle(taskTitle)).toBeVisible();
});

test("should run in parallel — test B creates its own task", async ({
  authenticatedPage,
}) => {
  const dashboard = new DashboardPage(authenticatedPage);
  await dashboard.waitForTasksLoaded();
  const taskTitle = `Parallel-B ${Date.now()}`;
  await dashboard.createTask(taskTitle);
  await expect(dashboard.getTaskByTitle(taskTitle)).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 7: Fixture override — custom viewport via use()
// ---------------------------------------------------------------------------
test.use({
  // Override the default viewport for this describe block
  viewport: { width: 375, height: 667 },
});

test("should display the dashboard correctly on a mobile viewport using fixture override", async ({
  authenticatedPage,
}) => {
  /**
   * `test.use()` at the file level overrides fixture values for all tests
   * that follow it in the same file (or the entire file if placed at the top).
   *
   * This lets you test responsive behaviour without a separate config file.
   * You can also scope overrides to a describe block for more control.
   */

  const viewport = authenticatedPage.viewportSize();
  expect(viewport?.width).toBe(375);
  expect(viewport?.height).toBe(667);

  // The dashboard should still render and be usable on mobile
  const dashboard = new DashboardPage(authenticatedPage);
  await dashboard.waitForTasksLoaded();
  await expect(dashboard.heading).toBeVisible();
  await expect(dashboard.createTaskButton).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 8: Shared state between tests via a worker-scoped inline fixture
// ---------------------------------------------------------------------------

/**
 * Worker-scoped fixtures are created once per worker process (not per test).
 * Use them for expensive shared resources: DB pools, auth tokens, etc.
 *
 * Here we create an auth token once and share it across two API-only tests.
 */
const workerTest = base.extend<
  object,
  { workerToken: string }
>({
  workerToken: [
    async ({ playwright }, use) => {
      // This runs once per worker, not once per test
      const ctx = await playwright.request.newContext({
        baseURL: process.env.BASE_URL ?? "http://localhost:3000",
      });
      const response = await ctx.post("/api/login", {
        data: { username: "user", password: "user123" },
      });
      const { token } = await response.json();
      await ctx.dispose();

      await use(token);
      // No teardown needed — the token is stateless
    },
    { scope: "worker" }, // ← worker-scoped: created once, shared across tests
  ],
});

workerTest(
  "should reuse worker-scoped token in first API test",
  async ({ playwright, workerToken }) => {
    const ctx = await playwright.request.newContext({
      baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    });
    const response = await ctx.get("/api/tasks", {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    expect(response.status()).toBe(200);
    await ctx.dispose();
  }
);

workerTest(
  "should reuse worker-scoped token in second API test",
  async ({ playwright, workerToken }) => {
    // workerToken is the SAME value as in the test above (same worker process)
    const ctx = await playwright.request.newContext({
      baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    });
    const healthResponse = await ctx.get("/api/health");
    expect(healthResponse.status()).toBe(200);
    // Token is available for all tests in this worker
    expect(workerToken).not.toBe("");
    await ctx.dispose();
  }
);
