/**
 * Module 3 — API CRUD Tests
 *
 * These tests exercise the demo app's REST API directly, without a browser.
 * Playwright's `request` fixture provides a lightweight HTTP client that
 * shares configuration (baseURL, headers) with the test runner.
 *
 * Test coverage:
 *   1.  Health check → 200
 *   2.  Login → token + user data
 *   3.  Login with bad credentials → 401
 *   4.  Get tasks → array with expected structure
 *   5.  Create task → 201 with task body
 *   6.  Update task → 200 with updated fields
 *   7.  Delete task (admin) → 200
 *   8.  Delete task (non-admin) → 403
 *   9.  Filter tasks by status
 *   10. Filter tasks by priority
 *   11. Search tasks by keyword
 *   12. Response time assertion (< 200ms)
 */

import { test, expect } from "@playwright/test";

// ─── Helpers ───────────────────────────────────────────────────────────────

/**
 * Log in and return the bearer token.
 * Extracted as a helper to keep test bodies focused on the API under test.
 */
async function getToken(
  request: Parameters<Parameters<typeof test>[1]>[0]["request"],
  username: "admin" | "user" | "readonly",
  password: string
): Promise<string> {
  const response = await request.post("/api/login", {
    data: { username, password },
  });
  expect(response.status()).toBe(200);
  const body = await response.json();
  return body.token as string;
}

// ─── Tests ─────────────────────────────────────────────────────────────────

// ---------------------------------------------------------------------------
// Test 1: Health check
// ---------------------------------------------------------------------------
test("should return HTTP 200 and status:ok from the health endpoint", async ({
  request,
}) => {
  // Arrange — nothing to set up

  // Act
  const response = await request.get("/api/health");

  // Assert
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({ status: "ok" });
});

// ---------------------------------------------------------------------------
// Test 2: Login returns token and user data
// ---------------------------------------------------------------------------
test("should return a token and user object on successful login", async ({
  request,
}) => {
  // Act
  const response = await request.post("/api/login", {
    data: { username: "user", password: "user123" },
  });

  // Assert — HTTP status
  expect(response.status()).toBe(200);

  // Assert — response body shape
  const body = await response.json();
  expect(body).toHaveProperty("token");
  expect(typeof body.token).toBe("string");
  expect(body.token.length).toBeGreaterThan(0);

  expect(body).toHaveProperty("user");
  expect(body.user).toMatchObject({
    username: "user",
    role: "user",
  });
});

// ---------------------------------------------------------------------------
// Test 3: Invalid credentials → 401
// ---------------------------------------------------------------------------
test("should return HTTP 401 when credentials are invalid", async ({
  request,
}) => {
  // Act
  const response = await request.post("/api/login", {
    data: { username: "user", password: "completely-wrong" },
  });

  // Assert
  expect(response.status()).toBe(401);

  // Some APIs return an error message in the body — assert it's meaningful
  const body = await response.json();
  expect(body).toHaveProperty("error");
});

// ---------------------------------------------------------------------------
// Test 4: Get tasks returns array with expected structure
// ---------------------------------------------------------------------------
test("should return an array of tasks with the expected schema from GET /api/tasks", async ({
  request,
}) => {
  // Arrange — authenticate
  const token = await getToken(request, "user", "user123");

  // Act
  const response = await request.get("/api/tasks", {
    headers: { Authorization: `Bearer ${token}` },
  });

  // Assert — status
  expect(response.status()).toBe(200);

  // Assert — body is an array
  const tasks = await response.json();
  expect(Array.isArray(tasks)).toBe(true);

  // Assert — each task has the expected fields
  for (const task of tasks) {
    expect(task).toHaveProperty("id");
    expect(task).toHaveProperty("title");
    expect(task).toHaveProperty("status");
    expect(task).toHaveProperty("priority");
    // Validate enum values
    expect(["pending", "in-progress", "completed"]).toContain(task.status);
    expect(["low", "medium", "high"]).toContain(task.priority);
  }
});

// ---------------------------------------------------------------------------
// Test 5: Create task → 201 with task data
// ---------------------------------------------------------------------------
test("should create a task and return 201 with the created task body", async ({
  request,
}) => {
  // Arrange
  const token = await getToken(request, "user", "user123");

  // Act
  const newTask = {
    title: `API Test Task ${Date.now()}`,
    description: "Created by api-crud.spec.ts",
    priority: "high",
  };
  const response = await request.post("/api/tasks", {
    data: newTask,
    headers: { Authorization: `Bearer ${token}` },
  });

  // Assert
  expect(response.status()).toBe(201);
  const created = await response.json();
  expect(created).toMatchObject({
    title: newTask.title,
    description: newTask.description,
    priority: newTask.priority,
    status: "pending", // default status for new tasks
  });
  expect(created).toHaveProperty("id");
});

// ---------------------------------------------------------------------------
// Test 6: Update task → 200 with updated fields
// ---------------------------------------------------------------------------
test("should update a task's status and return 200 with the updated fields", async ({
  request,
}) => {
  // Arrange — create a task first
  const token = await getToken(request, "user", "user123");
  const createResponse = await request.post("/api/tasks", {
    data: { title: `Update Target ${Date.now()}`, priority: "low" },
    headers: { Authorization: `Bearer ${token}` },
  });
  const { id } = await createResponse.json();

  // Act — change the status to 'in-progress'
  const updateResponse = await request.put(`/api/tasks/${id}`, {
    data: { status: "in-progress" },
    headers: { Authorization: `Bearer ${token}` },
  });

  // Assert
  expect(updateResponse.status()).toBe(200);
  const updated = await updateResponse.json();
  expect(updated.status).toBe("in-progress");
  expect(updated.id).toBe(id); // id must not change
});

// ---------------------------------------------------------------------------
// Test 7: Delete task as admin → 200
// ---------------------------------------------------------------------------
test("should delete a task when authenticated as admin and return 200", async ({
  request,
}) => {
  // Arrange — create a task as admin
  const adminToken = await getToken(request, "admin", "admin123");
  const createResponse = await request.post("/api/tasks", {
    data: { title: `Admin Delete ${Date.now()}`, priority: "medium" },
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const { id } = await createResponse.json();

  // Act
  const deleteResponse = await request.delete(`/api/tasks/${id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });

  // Assert
  expect(deleteResponse.status()).toBe(200);

  // Confirm the task is gone by attempting to retrieve it
  const getResponse = await request.get(`/api/tasks/${id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  expect(getResponse.status()).toBe(404);
});

// ---------------------------------------------------------------------------
// Test 8: Delete task as non-admin → 403
// ---------------------------------------------------------------------------
test("should return HTTP 403 when a non-admin user tries to delete a task", async ({
  request,
}) => {
  // Arrange — create a task as the regular user
  const userToken = await getToken(request, "user", "user123");
  const createResponse = await request.post("/api/tasks", {
    data: { title: `Non-Admin Delete ${Date.now()}`, priority: "low" },
    headers: { Authorization: `Bearer ${userToken}` },
  });
  const { id } = await createResponse.json();

  // Act — attempt deletion with the regular user token
  const deleteResponse = await request.delete(`/api/tasks/${id}`, {
    headers: { Authorization: `Bearer ${userToken}` },
  });

  // Assert — must be forbidden, not 200 or 404
  expect(deleteResponse.status()).toBe(403);
});

// ---------------------------------------------------------------------------
// Test 9: Filter tasks by status
// ---------------------------------------------------------------------------
test("should filter tasks by status query parameter", async ({ request }) => {
  // Arrange — create tasks with different statuses
  const token = await getToken(request, "user", "user123");
  const headers = { Authorization: `Bearer ${token}` };

  // Create a 'completed' task
  const completedTask = await request.post("/api/tasks", {
    data: { title: `Filter Status ${Date.now()}`, priority: "medium" },
    headers,
  });
  const { id: completedId } = await completedTask.json();
  await request.put(`/api/tasks/${completedId}`, {
    data: { status: "completed" },
    headers,
  });

  // Act — request only completed tasks
  const filterResponse = await request.get("/api/tasks?status=completed", {
    headers,
  });

  // Assert
  expect(filterResponse.status()).toBe(200);
  const tasks = await filterResponse.json();
  // Every returned task must have status 'completed'
  for (const task of tasks) {
    expect(task.status).toBe("completed");
  }
});

// ---------------------------------------------------------------------------
// Test 10: Filter tasks by priority
// ---------------------------------------------------------------------------
test("should filter tasks by priority query parameter", async ({ request }) => {
  // Arrange — create a high-priority task
  const token = await getToken(request, "user", "user123");
  await request.post("/api/tasks", {
    data: { title: `High Priority ${Date.now()}`, priority: "high" },
    headers: { Authorization: `Bearer ${token}` },
  });

  // Act
  const response = await request.get("/api/tasks?priority=high", {
    headers: { Authorization: `Bearer ${token}` },
  });

  // Assert
  expect(response.status()).toBe(200);
  const tasks = await response.json();
  for (const task of tasks) {
    expect(task.priority).toBe("high");
  }
});

// ---------------------------------------------------------------------------
// Test 11: Search tasks by keyword
// ---------------------------------------------------------------------------
test("should return matching tasks when searching by keyword", async ({
  request,
}) => {
  // Arrange — create a task with a unique title
  const token = await getToken(request, "user", "user123");
  const uniqueKeyword = `UniqueKeyword${Date.now()}`;
  await request.post("/api/tasks", {
    data: { title: `Task with ${uniqueKeyword}`, priority: "low" },
    headers: { Authorization: `Bearer ${token}` },
  });

  // Act
  const response = await request.get(
    `/api/tasks?search=${encodeURIComponent(uniqueKeyword)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  // Assert
  expect(response.status()).toBe(200);
  const tasks = await response.json();
  // All results should contain the keyword
  expect(tasks.length).toBeGreaterThanOrEqual(1);
  expect(
    tasks.every((t: { title: string }) =>
      t.title.toLowerCase().includes(uniqueKeyword.toLowerCase())
    )
  ).toBe(true);
});

// ---------------------------------------------------------------------------
// Test 12: Response time assertions (< 200ms)
// ---------------------------------------------------------------------------
test("should respond to GET /api/tasks within 200ms", async ({ request }) => {
  /**
   * Response-time testing with Playwright: record the wall-clock time
   * around the request and assert it's below a threshold.
   *
   * Tip: Run this against a production-like environment for meaningful
   * SLA validation. Local dev servers are faster but less representative.
   */

  const token = await getToken(request, "user", "user123");

  const start = Date.now();
  const response = await request.get("/api/tasks", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const elapsed = Date.now() - start;

  expect(response.status()).toBe(200);

  // Assert response time — 200ms is a generous budget for localhost.
  // Tighten to 100ms for a production SLA, or loosen in slow CI environments.
  expect(elapsed).toBeLessThan(200);
});
