/**
 * Module 3 — Network Interception & Monitoring
 *
 * Beyond mocking, Playwright lets you OBSERVE network traffic without changing
 * it. This is powerful for:
 *   • Asserting on the request payload a form submission produces
 *   • Verifying response headers (CORS, content-type, cache-control)
 *   • Capturing all requests made during a user flow for audit
 *   • Detecting unexpected failed requests (regressions in JS bundles)
 *   • Waiting for a specific API call before asserting on the UI
 *
 * Test coverage:
 *   1.  Wait for a specific API call before asserting
 *   2.  Capture all network requests during a flow
 *   3.  Verify no failed requests during navigation
 *   4.  Assert request payload on form submission
 *   5.  Assert response headers (content-type, CORS)
 *   6.  Monitor WebSocket connections (documented approach)
 */

import { test, expect, type Request } from "@playwright/test";

// ─── Helpers ───────────────────────────────────────────────────────────────

async function loginViaApi(
  request: Parameters<Parameters<typeof test>[1]>[0]["request"]
): Promise<string> {
  const response = await request.post("/api/login", {
    data: { username: "user", password: "user123" },
  });
  const { token } = await response.json();
  return token as string;
}

// ─── Tests ─────────────────────────────────────────────────────────────────

// ---------------------------------------------------------------------------
// Test 1: Wait for a specific API call before asserting
// ---------------------------------------------------------------------------
test("should wait for the tasks API response before asserting on the task list", async ({
  page,
  request,
}) => {
  /**
   * `page.waitForResponse()` returns a Promise that resolves when a matching
   * response is received. By combining it with a triggering action in
   * Promise.all(), we avoid both:
   *   • Asserting before the response arrives (flaky — the list might not render)
   *   • Adding arbitrary timeouts (brittle — slow CI breaks the test)
   *
   * This is the Playwright-idiomatic way to synchronise with API calls.
   */

  // Arrange
  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  // Act — navigate and capture the tasks response simultaneously
  const [tasksResponse] = await Promise.all([
    // Resolve when a GET /api/tasks response arrives (any URL containing the path)
    page.waitForResponse((resp) =>
      resp.url().includes("/api/tasks") && resp.request().method() === "GET"
    ),
    page.goto("/dashboard"),
  ]);

  // Assert — the API call returned successfully
  expect(tasksResponse.status()).toBe(200);
  const tasks = await tasksResponse.json();
  expect(Array.isArray(tasks)).toBe(true);

  // And the UI rendered the task list
  await expect(page.getByTestId("task-list")).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 2: Capture all network requests during a flow
// ---------------------------------------------------------------------------
test("should capture all network requests made while creating a task", async ({
  page,
  request,
}) => {
  /**
   * `page.on('request', ...)` fires for every request the browser makes.
   * Record them into an array and analyse after the flow completes.
   *
   * Use-cases:
   *   • Ensure a "search as you type" feature doesn't fire too many requests
   *   • Audit third-party tracking pixels
   *   • Document which API calls a feature relies on
   */

  // Arrange
  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  const capturedRequests: Request[] = [];
  page.on("request", (req) => capturedRequests.push(req));

  await page.goto("/dashboard");
  await page.getByTestId("task-list").waitFor();

  // Clear the array so we only capture requests from the create-task flow
  capturedRequests.length = 0;

  // Act — create a task
  await page.getByTestId("create-task-button").click();
  await page.getByTestId("task-title-input").fill("Network Capture Test");
  await page.getByTestId("task-priority-select").selectOption("medium");

  const [createResponse] = await Promise.all([
    page.waitForResponse((resp) =>
      resp.url().includes("/api/tasks") && resp.request().method() === "POST"
    ),
    page.getByTestId("submit-task-button").click(),
  ]);

  // Assert — the POST request was made
  expect(createResponse.status()).toBe(201);

  // Inspect the captured requests
  const apiRequests = capturedRequests.filter((r) =>
    r.url().includes("/api/")
  );
  // At minimum a POST to /api/tasks should have been captured
  const postRequest = apiRequests.find(
    (r) => r.method() === "POST" && r.url().includes("/api/tasks")
  );
  expect(postRequest).toBeDefined();
});

// ---------------------------------------------------------------------------
// Test 3: Verify no failed requests during navigation
// ---------------------------------------------------------------------------
test("should complete dashboard navigation with no failed network requests", async ({
  page,
  request,
}) => {
  /**
   * Failed requests (status 4xx/5xx) during normal navigation are often
   * regressions introduced by bad deploys, missing assets, or config errors.
   * This test catches them automatically.
   *
   * Common real-world failures this catches:
   *   • A JS bundle reference that was renamed or deleted
   *   • A CSS file that moved without updating the HTML
   *   • An API endpoint that was removed but the UI still calls
   */

  const failedResponses: { url: string; status: number }[] = [];

  // Listen for ALL responses and record failures
  page.on("response", (resp) => {
    if (resp.status() >= 400) {
      failedResponses.push({ url: resp.url(), status: resp.status() });
    }
  });

  // Arrange + Act
  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);
  await page.goto("/dashboard");
  await page.getByTestId("task-list").waitFor();

  // Assert — zero failed requests
  expect(failedResponses).toHaveLength(0);
  // If this fails, the error message shows exactly which URLs failed:
  // e.g., [ { url: 'http://localhost:3000/api/users', status: 403 } ]
});

// ---------------------------------------------------------------------------
// Test 4: Assert request payload on form submission
// ---------------------------------------------------------------------------
test("should send the correct request payload when the login form is submitted", async ({
  page,
}) => {
  /**
   * This test validates what the browser actually SENDS, not just what the
   * server returns. Useful for catching client-side bugs like:
   *   • Form field name mismatches
   *   • Missing fields (e.g., remember_me not included)
   *   • Wrong content-type (form-data vs. JSON)
   */

  // Arrange — intercept the login request before navigating
  let capturedPayload: Record<string, unknown> | null = null;

  page.on("request", async (req) => {
    if (req.url().includes("/api/login") && req.method() === "POST") {
      try {
        capturedPayload = req.postDataJSON() as Record<string, unknown>;
      } catch {
        // postDataJSON throws if the body is not JSON; ignore
      }
    }
  });

  // Act
  await page.goto("/");
  await page.getByTestId("username-input").fill("user");
  await page.getByTestId("password-input").fill("user123");

  await Promise.all([
    page.waitForResponse((resp) => resp.url().includes("/api/login")),
    page.getByTestId("login-button").click(),
  ]);

  // Assert — the exact payload the client sent
  expect(capturedPayload).not.toBeNull();
  expect(capturedPayload).toMatchObject({
    username: "user",
    password: "user123",
  });
});

// ---------------------------------------------------------------------------
// Test 5: Assert response headers (CORS, content-type)
// ---------------------------------------------------------------------------
test("should return the correct content-type header from the tasks API", async ({
  page,
  request,
}) => {
  /**
   * Response headers carry important metadata:
   *   • Content-Type — ensures the browser parses the body correctly
   *   • Access-Control-Allow-Origin — CORS header for cross-origin requests
   *   • Cache-Control — controls caching behaviour
   *   • X-Content-Type-Options — security header preventing MIME sniffing
   *
   * We assert on headers both via the browser (page.waitForResponse)
   * and directly via the `request` fixture for comparison.
   */

  // ── Browser-level header assertion ────────────────────────────────────────
  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  const [tasksResponse] = await Promise.all([
    page.waitForResponse((resp) =>
      resp.url().includes("/api/tasks") && resp.request().method() === "GET"
    ),
    page.goto("/dashboard"),
  ]);

  // Content-Type must indicate JSON
  const contentType = tasksResponse.headers()["content-type"];
  expect(contentType).toMatch(/application\/json/i);

  // ── Direct API header assertion ───────────────────────────────────────────
  const directResponse = await request.get("/api/tasks", {
    headers: { Authorization: `Bearer ${token}` },
  });

  const directContentType = directResponse.headers()["content-type"];
  expect(directContentType).toMatch(/application\/json/i);

  // Optionally assert CORS header if the server sets one
  // const cors = directResponse.headers()['access-control-allow-origin'];
  // expect(cors).toBe('*'); // or the expected origin
});

// ---------------------------------------------------------------------------
// Test 6: Monitor WebSocket connections (documented approach)
// ---------------------------------------------------------------------------
test("should document how to monitor WebSocket connections in Playwright", async ({
  page,
  request,
}) => {
  /**
   * The demo app uses HTTP polling, not WebSockets. However, many real-world
   * apps use WebSockets for live updates (notifications, real-time dashboards).
   *
   * ── HOW TO MONITOR WEBSOCKETS ─────────────────────────────────────────────
   *
   *   page.on('websocket', (ws) => {
   *     console.log('WebSocket opened:', ws.url());
   *
   *     ws.on('framesent', (frame) => {
   *       console.log('Sent:', frame.payload);
   *     });
   *
   *     ws.on('framereceived', (frame) => {
   *       console.log('Received:', frame.payload);
   *     });
   *
   *     ws.on('close', () => {
   *       console.log('WebSocket closed');
   *     });
   *   });
   *
   *   await page.goto('/realtime-dashboard');
   *
   * ── ASSERTING ON WEBSOCKET MESSAGES ────────────────────────────────────────
   *
   *   const wsPromise = page.waitForEvent('websocket');
   *   await page.goto('/realtime-dashboard');
   *   const ws = await wsPromise;
   *
   *   const framePromise = ws.waitForEvent('framereceived');
   *   // trigger a server push...
   *   const frame = await framePromise;
   *   const data = JSON.parse(frame.payload as string);
   *   expect(data.type).toBe('task_updated');
   *
   * ── MOCKING WEBSOCKET MESSAGES ─────────────────────────────────────────────
   *
   *   Playwright does not natively mock WebSocket frames, but you can:
   *   1. Use a custom WebSocket server in your test environment
   *   2. Intercept the WS upgrade request with page.route() and return a mock
   *   3. Use page.evaluate() to send custom messages into the WS connection
   *
   * ── THIS TEST ─────────────────────────────────────────────────────────────
   * Since the demo app is HTTP-only, we verify the HTTP polling pattern
   * instead and document the WS approach for reference.
   */

  const token = await loginViaApi(request);
  await page.context().addCookies([
    { name: "auth_token", value: token, domain: "localhost", path: "/" },
  ]);

  // Track WebSocket connections (will be 0 for the demo app)
  const openedWebSockets: string[] = [];
  page.on("websocket", (ws) => openedWebSockets.push(ws.url()));

  await page.goto("/dashboard");
  await page.getByTestId("task-list").waitFor();

  // The demo app does NOT open WebSockets; this assertion will pass.
  // For a WS-enabled app, change this expectation accordingly.
  expect(openedWebSockets.length).toBe(0);

  // The app uses polling or initial SSR instead — verify the initial load
  // happened via a normal HTTP request (already covered in Test 1, shown here
  // for context).
  await expect(page.getByTestId("task-list")).toBeVisible();
});
