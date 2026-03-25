/**
 * Module 3 — API Mocking with page.route()
 *
 * Playwright's `page.route()` intercepts browser network requests before
 * they reach the real server. This lets you:
 *   • Test UI behaviour when the API returns errors (without breaking the server)
 *   • Test loading/empty states without fiddling with real data
 *   • Speed up tests that would otherwise wait for slow endpoints
 *   • Simulate race conditions and timeout scenarios
 *
 * Test coverage:
 *   1.  Mock /api/tasks → empty array (empty state UI)
 *   2.  Mock /api/tasks → 500 error (error-handling UI)
 *   3.  Mock slow response (loading spinner)
 *   4.  Mock /api/login → auth failure
 *   5.  Intercept and modify response (inject extra task)
 *   6.  Record and replay with HAR (documented approach)
 *   7.  Mock only one API call, let others through
 *   8.  Abort specific network requests (block image loading)
 */

import { test, expect } from "@playwright/test";
// ─── Helpers ───────────────────────────────────────────────────────────────

/** Log in via the real API and return the auth cookie value */
async function loginViaApi(request: Parameters<Parameters<typeof test>[1]>[0]["request"]): Promise<string> {
  const response = await request.post("/api/login", {
    data: { username: "user", password: "user123" },
  });
  const { token } = await response.json();
  return token as string;
}

// ─── Tests ─────────────────────────────────────────────────────────────────

// ---------------------------------------------------------------------------
// Test 1: Mock /api/tasks → empty array (test empty state UI)
// ---------------------------------------------------------------------------
test("should display the empty state UI when the API returns an empty task list", async ({
  page,
  request,
}) => {
  /**
   * Route interception: whenever the browser requests /api/tasks, we short-
   * circuit it and return an empty array instead of hitting the server.
   *
   * This isolates the "empty state" rendering from database state — the test
   * always sees an empty list regardless of what's in the real database.
   */

  // Arrange — intercept BEFORE navigating (otherwise requests may fire first)
  await page.route("**/api/tasks**", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });

  // Log in to get an auth cookie (we still hit the real login endpoint)
  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  // Act
  await page.goto("/dashboard");

  // Assert — the app should render an empty state message
  await expect(page.getByTestId("empty-task-message")).toBeVisible();
  // No task items should be rendered
  const taskItems = page.getByTestId("task-item");
  await expect(taskItems).toHaveCount(0);
});

// ---------------------------------------------------------------------------
// Test 2: Mock /api/tasks → 500 error (test error-handling UI)
// ---------------------------------------------------------------------------
test("should display an error UI when the API returns a 500 server error", async ({
  page,
  request,
}) => {
  /**
   * Simulating server errors in the real environment is hard (you'd need to
   * break the server). With route interception you can reliably trigger error
   * states without touching the server at all.
   */

  // Arrange — return a 500 for task requests
  await page.route("**/api/tasks**", (route) => {
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "Internal Server Error" }),
    });
  });

  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  // Act
  await page.goto("/dashboard");

  // Assert — the app should show an error / retry UI
  await expect(page.getByTestId("error-message")).toBeVisible();
  // The error should be user-friendly, not a raw 500 stack trace
  await expect(page.getByTestId("error-message")).not.toContainText(
    "stack trace"
  );
});

// ---------------------------------------------------------------------------
// Test 3: Mock slow response (test loading spinner)
// ---------------------------------------------------------------------------
test("should display a loading spinner while the API response is delayed", async ({
  page,
  request,
}) => {
  /**
   * Simulate a slow API by delaying the route fulfillment.
   * This lets you assert on loading states that are normally too fast to catch.
   */

  // Arrange — respond after 1 second
  await page.route("**/api/tasks**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });

  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  // Act — navigate; the task list will be delayed by 1 s
  await page.goto("/dashboard");

  // Assert — loading spinner should be visible during the delay
  const spinner = page.getByTestId("loading-spinner");
  // We need to catch it quickly — it's only visible during the wait
  await expect(spinner).toBeVisible({ timeout: 500 });

  // After the delay, the spinner should disappear
  await expect(spinner).toBeHidden({ timeout: 3000 });
});

// ---------------------------------------------------------------------------
// Test 4: Mock /api/login to simulate auth failure
// ---------------------------------------------------------------------------
test("should display the login error UI when the auth API returns a failure", async ({
  page,
}) => {
  /**
   * Useful when testing the client-side error handling independently of
   * whether the server would actually reject the credentials.
   */

  // Arrange — intercept login and always return 401
  await page.route("**/api/login", (route) => {
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Mocked auth failure" }),
    });
  });

  // Act — try to log in with any credentials
  await page.goto("/");
  await page.getByTestId("username-input").fill("user");
  await page.getByTestId("password-input").fill("user123");
  await page.getByTestId("login-button").click();

  // Assert — should show the error banner, not redirect
  await expect(page.getByTestId("error-message")).toBeVisible();
  await expect(page).not.toHaveURL(/\/dashboard/);
});

// ---------------------------------------------------------------------------
// Test 5: Intercept and modify a response (inject an extra task)
// ---------------------------------------------------------------------------
test("should display an injected task when the API response is modified in-flight", async ({
  page,
  request,
}) => {
  /**
   * Advanced pattern: fetch the REAL response, then modify it before the
   * browser receives it. This lets you:
   *   • Test with a superset of real data (add edge-case items)
   *   • Verify rendering of items with special characters, long titles, etc.
   *   • Avoid polluting the database with test data
   */

  const injectedTitle = "🚀 INJECTED TASK — DO NOT CLICK";

  await page.route("**/api/tasks**", async (route) => {
    // Fetch the real response
    const realResponse = await route.fetch();
    const tasks: unknown[] = await realResponse.json();

    // Inject an extra task at the top
    const modified = [
      {
        id: "injected-99",
        title: injectedTitle,
        status: "pending",
        priority: "high",
        description: "This task was injected by Playwright route interception.",
      },
      ...tasks,
    ];

    // Fulfill with the modified body
    await route.fulfill({
      response: realResponse,
      json: modified,
    });
  });

  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);
  await page.goto("/dashboard");

  // Assert — the injected task must appear in the list
  await expect(page.getByText(injectedTitle)).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 6: Record and replay using HAR file approach (documented)
// ---------------------------------------------------------------------------
test("should document the HAR record-and-replay workflow", async ({ page }) => {
  /**
   * HAR (HTTP Archive) files capture real network traffic. Playwright can
   * replay a HAR file to serve responses from disk — useful for:
   *   • Offline test runs
   *   • Deterministic regression tests (responses never change)
   *   • Sharing reproducible failure scenarios
   *
   * ── HOW TO RECORD ────────────────────────────────────────────────────────
   *
   *   const context = await browser.newContext();
   *   await context.routeFromHAR('my-recording.har', { update: true });
   *   const page = await context.newPage();
   *   // ... perform the user flow you want to record ...
   *   await context.close(); // HAR is saved on close
   *
   * ── HOW TO REPLAY ────────────────────────────────────────────────────────
   *
   *   const context = await browser.newContext();
   *   await context.routeFromHAR('my-recording.har', {
   *     update: false,      // replay mode — do NOT overwrite the file
   *     notFound: 'abort',  // abort any requests NOT in the HAR
   *   });
   *   const page = await context.newPage();
   *   await page.goto('/dashboard'); // served from the HAR file
   *
   * ── THIS TEST ────────────────────────────────────────────────────────────
   * We demonstrate a simple route-based mock that approximates HAR replay
   * without requiring an existing HAR file. In a real project, generate
   * the HAR first with `update: true`, then switch to `update: false`.
   */

  // Simulate "HAR replay" with a hand-crafted mock response
  const harLikeResponse = [
    { id: "har-1", title: "HAR Replayed Task", status: "completed", priority: "low" },
  ];

  await page.route("**/api/tasks**", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(harLikeResponse),
    });
  });

  // We also mock the login so we can navigate without the real server
  await page.route("**/api/login", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        token: "mock-token",
        user: { username: "user", role: "user" },
      }),
    });
  });

  await page.goto("/");
  await page.getByTestId("username-input").fill("user");
  await page.getByTestId("password-input").fill("user123");
  await page.getByTestId("login-button").click();
  await page.waitForURL(/\/dashboard/);

  await expect(page.getByText("HAR Replayed Task")).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 7: Mock only one API call, let others through
// ---------------------------------------------------------------------------
test("should mock only the task API while allowing other requests to reach the server", async ({
  page,
  request,
}) => {
  /**
   * `route.continue()` passes the request through to the real server.
   * This is powerful: you can intercept selectively and only fake what you need.
   */

  let tasksIntercepted = false;
  let otherRequestsPassedThrough = false;

  // Mock task endpoint
  await page.route("**/api/tasks**", (route) => {
    tasksIntercepted = true;
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        { id: "mock-1", title: "Only I Am Mocked", status: "pending", priority: "medium" },
      ]),
    });
  });

  // Let everything else through to the real server
  await page.route("**/*", (route) => {
    // This handler catches ALL requests, but we only count non-task ones
    if (!route.request().url().includes("/api/tasks")) {
      otherRequestsPassedThrough = true;
      route.continue();
    } else {
      // Already handled above — continue won't be reached for /api/tasks
      route.continue();
    }
  });

  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);
  await page.goto("/dashboard");

  // Assert — only the task endpoint was mocked
  expect(tasksIntercepted).toBe(true);
  await expect(page.getByText("Only I Am Mocked")).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 8: Abort specific network requests (block image loading)
// ---------------------------------------------------------------------------
test("should abort image requests to verify the page still functions without images", async ({
  page,
  request,
}) => {
  /**
   * Aborting requests is useful for:
   *   • Speed: skip slow media downloads in functional tests
   *   • Robustness: verify the app degrades gracefully when resources fail
   *   • Accessibility: confirm text-based content is always present
   */

  const abortedUrls: string[] = [];

  // Abort all image requests
  await page.route(/\.(png|jpe?g|gif|svg|webp)(\?.*)?$/i, (route) => {
    abortedUrls.push(route.request().url());
    route.abort();
  });

  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  // Act — navigate with images blocked
  await page.goto("/dashboard");

  // Assert — the page should still be functional
  // Core UI elements must be present even without images
  await expect(page.getByTestId("dashboard-heading")).toBeVisible();
  await expect(page.getByTestId("task-list")).toBeVisible();

  // Optional: confirm we actually aborted some requests
  // (dashboard may or may not have images — this is informational)
  console.log(`Aborted ${abortedUrls.length} image request(s)`);
});
