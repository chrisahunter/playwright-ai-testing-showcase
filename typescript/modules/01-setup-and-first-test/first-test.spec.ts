/**
 * Module 1 — First Tests
 *
 * These eight tests cover Playwright's core fundamentals:
 *   1. Page navigation and title assertion
 *   2. Form fill + submit + redirect
 *   3. Error-state UI after failed login
 *   4. Screenshot capture
 *   5. Responsive viewport switching
 *   6. Keyboard navigation
 *   7. Page load performance measurement
 *   8. REST API health check
 *
 * Each test is completely independent — no shared state between tests.
 * We follow the Arrange / Act / Assert (AAA) pattern throughout.
 */

import { test, expect, type Page } from "@playwright/test";

// ---------------------------------------------------------------------------
// Test 1: Navigate to the login page and verify the title
// ---------------------------------------------------------------------------
test("should display the correct page title on the login page", async ({
  page,
}) => {
  // Arrange — nothing to set up, browser is fresh

  // Act
  await page.goto("/");

  // Assert
  // `toHaveTitle` retries automatically until the title matches or times out,
  // so we don't need an explicit waitForLoadState() call.
  await expect(page).toHaveTitle(/Login/i);
});

// ---------------------------------------------------------------------------
// Test 2: Fill the login form, submit it, and verify redirect to /dashboard
// ---------------------------------------------------------------------------
test("should redirect to the dashboard after a successful login", async ({
  page,
}) => {
  // Arrange
  await page.goto("/");

  // Act — fill and submit the form using stable data-testid selectors
  await page.getByTestId("username-input").fill("user");
  await page.getByTestId("password-input").fill("user123");
  await page.getByTestId("login-button").click();

  // Assert — the URL should change to /dashboard and the heading should appear
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByTestId("dashboard-heading")).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 3: Submit invalid credentials and verify the error message
// ---------------------------------------------------------------------------
test("should show an error message when credentials are invalid", async ({
  page,
}) => {
  // Arrange
  await page.goto("/");

  // Act — deliberately wrong password
  await page.getByTestId("username-input").fill("user");
  await page.getByTestId("password-input").fill("WRONG_PASSWORD");
  await page.getByTestId("login-button").click();

  // Assert
  // The app renders an error banner; we verify it is visible and contains
  // meaningful text so the user knows what went wrong.
  const errorBanner = page.getByTestId("error-message");
  await expect(errorBanner).toBeVisible();
  await expect(errorBanner).toContainText(/invalid/i);

  // The URL must NOT have changed — the user stays on the login page.
  await expect(page).toHaveURL(/\/$/);
});

// ---------------------------------------------------------------------------
// Test 4: Take a screenshot of the login page
// ---------------------------------------------------------------------------
test("should take a screenshot of the login page", async ({ page }) => {
  // Arrange
  await page.goto("/");

  // Act
  // Screenshots are saved relative to the project root (or the configured
  // `outputDir`). They are useful for:
  //   • Manual inspection after a CI run
  //   • Visual regression baselines (see Module 4)
  //   • Debugging unexpected failures
  await page.screenshot({ path: "screenshots/login-page.png", fullPage: true });

  // Assert — we can also assert directly on the screenshot byte array,
  // but for a first test we simply verify the page is still in a good state.
  await expect(page.getByTestId("login-form")).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 5: Verify the login form is responsive across viewport sizes
// ---------------------------------------------------------------------------
test("should render the login form correctly at both desktop and mobile viewport sizes", async ({
  page,
}) => {
  await page.goto("/");

  // ── Desktop check ──────────────────────────────────────────────────────────
  // Arrange — most Playwright configs default to a desktop viewport (1280×720).
  await page.setViewportSize({ width: 1280, height: 720 });

  // Assert — the form container should be visible and centred on desktop.
  const form = page.getByTestId("login-form");
  await expect(form).toBeVisible();

  const desktopBox = await form.boundingBox();
  expect(desktopBox).not.toBeNull();
  // On desktop the form should be narrower than the viewport (not full-width).
  expect(desktopBox!.width).toBeLessThan(1280);

  // ── Mobile check ───────────────────────────────────────────────────────────
  // Arrange — switch to a typical mobile viewport.
  await page.setViewportSize({ width: 375, height: 667 });

  // Act — reload so the responsive CSS re-evaluates (some apps need this).
  await page.reload();

  // Assert — the form must still be visible and usable on small screens.
  await expect(form).toBeVisible();
  const mobileBox = await form.boundingBox();
  expect(mobileBox).not.toBeNull();
  // On mobile the form typically expands to nearly fill the viewport width.
  expect(mobileBox!.width).toBeGreaterThan(300);
});

// ---------------------------------------------------------------------------
// Test 6: Keyboard navigation through the form fields
// ---------------------------------------------------------------------------
test("should allow keyboard navigation through all login form fields", async ({
  page,
}) => {
  // Arrange
  await page.goto("/");

  // Act — Tab from the username field through the entire form
  // We click the username field first to establish focus, then rely on Tab
  // to move between fields in DOM order.
  const usernameInput = page.getByTestId("username-input");
  await usernameInput.click();

  // Tab 1 → password field
  await page.keyboard.press("Tab");
  const passwordInput = page.getByTestId("password-input");
  await expect(passwordInput).toBeFocused();

  // Tab 2 → remember-me checkbox
  await page.keyboard.press("Tab");
  const rememberMe = page.getByTestId("remember-me-checkbox");
  await expect(rememberMe).toBeFocused();

  // Tab 3 → login button
  await page.keyboard.press("Tab");
  const loginButton = page.getByTestId("login-button");
  await expect(loginButton).toBeFocused();

  // Assert — pressing Enter on the focused button should submit the form.
  // Fill in valid credentials first so the form submission is successful.
  await usernameInput.fill("user");
  await passwordInput.fill("user123");
  await loginButton.press("Enter");
  await expect(page).toHaveURL(/\/dashboard/);
});

// ---------------------------------------------------------------------------
// Test 7: Measure page load performance
// ---------------------------------------------------------------------------
test("should load the login page within an acceptable time budget", async ({
  page,
}) => {
  // Playwright exposes the Navigation Timing API through evaluate().
  // We navigate and then read the browser-measured timings.

  const startTime = Date.now();
  await page.goto("/", { waitUntil: "networkidle" });
  const wallClockMs = Date.now() - startTime;

  // Wall-clock time includes network RTT (helpful in CI environments).
  // For a local dev server 2 s is a generous budget.
  expect(wallClockMs).toBeLessThan(2000);

  // Browser Navigation Timing gives us more precise breakdown.
  const navigationTiming = await page.evaluate(() => {
    const [entry] = performance.getEntriesByType(
      "navigation"
    ) as PerformanceNavigationTiming[];
    return {
      // Time-to-first-byte
      ttfb: entry.responseStart - entry.startTime,
      // DOM interactive (HTML parsed, deferred scripts running)
      domInteractive: entry.domInteractive - entry.startTime,
      // Full load event
      loadEventEnd: entry.loadEventEnd - entry.startTime,
    };
  });

  // These thresholds are intentionally generous for a local server.
  // Tighten them in a performance-focused test suite.
  expect(navigationTiming.ttfb).toBeLessThan(500);
  expect(navigationTiming.domInteractive).toBeLessThan(1000);
  expect(navigationTiming.loadEventEnd).toBeLessThan(2000);
});

// ---------------------------------------------------------------------------
// Test 8: Verify the health-check API endpoint returns HTTP 200
// ---------------------------------------------------------------------------
test("should return HTTP 200 from the health check endpoint", async ({
  request,
}) => {
  // Playwright's `request` fixture provides a lightweight HTTP client.
  // This is ideal for sanity-checking API endpoints without spinning up
  // a full browser context — fast and reliable.

  // Arrange — no setup needed; `request` is a fresh APIRequestContext.

  // Act
  const response = await request.get("/api/health");

  // Assert — the endpoint must be reachable and return a success status.
  expect(response.status()).toBe(200);

  // Optionally assert the response body has the expected shape.
  const body = await response.json();
  expect(body).toMatchObject({ status: "ok" });
});
