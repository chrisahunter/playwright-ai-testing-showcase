/**
 * Module 2 — Page Objects in Practice
 *
 * These ten tests demonstrate the Page Object Model (POM) pattern.
 * Compare how clean the test bodies are vs. the raw Playwright calls
 * in Module 1 — the page objects absorb all selector knowledge.
 *
 * Import the extended `test` from our fixtures file so we get the page
 * object fixtures automatically injected.
 */

import { test, expect } from "../../fixtures/test-fixtures";
import { LoginPage } from "../../pages/login.page";
import { DashboardPage } from "../../pages/dashboard.page";

// ---------------------------------------------------------------------------
// Test 1: Login flow using LoginPage
// ---------------------------------------------------------------------------
test("should log in successfully using the LoginPage page object", async ({
  loginPage,
}) => {
  /**
   * The loginPage fixture creates a LoginPage instance bound to the current
   * test's browser page. No setup code in the test body.
   */

  // Arrange
  await loginPage.goto();

  // Act
  await loginPage.login("user", "user123");

  // Assert — verify we landed on the dashboard
  await expect(loginPage.page).toHaveURL(/\/dashboard/);
});

// ---------------------------------------------------------------------------
// Test 2: Create a task using DashboardPage
// ---------------------------------------------------------------------------
test("should create a new task using the DashboardPage page object", async ({
  loginPage,
  dashboardPage,
}) => {
  // Arrange — log in first
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");

  // Act — the DashboardPage.createTask method handles the modal interaction
  const taskTitle = `POM Task ${Date.now()}`;
  await dashboardPage.createTask(taskTitle, "Created via page object", "high");

  // Assert — the task should now appear in the list
  const taskLocator = dashboardPage.getTaskByTitle(taskTitle);
  await expect(taskLocator).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 3: Search and filter tasks
// ---------------------------------------------------------------------------
test("should search and filter tasks using DashboardPage methods", async ({
  loginPage,
  dashboardPage,
}) => {
  // Arrange
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");

  // First create a uniquely named task to search for
  const uniqueTitle = `SearchTarget-${Date.now()}`;
  await dashboardPage.createTask(uniqueTitle, "", "medium");

  // Act — search for the unique title
  await dashboardPage.searchTasks(uniqueTitle);

  // Assert — should find exactly one result
  const count = await dashboardPage.getTaskCount();
  expect(count).toBeGreaterThanOrEqual(1);

  const taskLocator = dashboardPage.getTaskByTitle(uniqueTitle);
  await expect(taskLocator).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 4: Navigate between pages using page objects
// ---------------------------------------------------------------------------
test("should navigate between dashboard, profile, and settings pages", async ({
  loginPage,
  dashboardPage,
  profilePage,
  settingsPage,
}) => {
  // Arrange — log in
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");

  // Act + Assert — each goto() method verifies the page rendered correctly
  await dashboardPage.goto();
  await expect(dashboardPage.heading).toBeVisible();

  await profilePage.goto();
  await expect(profilePage.heading).toBeVisible();

  await settingsPage.goto();
  await expect(settingsPage.heading).toBeVisible();

  // Navigate back to dashboard
  await dashboardPage.goto();
  await expect(dashboardPage.heading).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 5: Verify admin-only access is denied for non-admin users
// ---------------------------------------------------------------------------
test("should show a forbidden message when a non-admin accesses /admin", async ({
  loginPage,
  adminPage,
}) => {
  // Arrange — log in as a regular user
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");

  // Act — navigate to the admin panel
  await adminPage.goto();

  // Assert — the admin panel content must NOT be visible
  const isAdminVisible = await adminPage.isAdminPanelVisible();
  expect(isAdminVisible).toBe(false);

  // The forbidden message must be visible
  await expect(adminPage.forbiddenMessage).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 6: Update profile using ProfilePage
// ---------------------------------------------------------------------------
test("should update the user display name using the ProfilePage page object", async ({
  loginPage,
  profilePage,
}) => {
  // Arrange
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");
  await profilePage.goto();

  // Act
  await profilePage.updateName("Jane", "Tester");

  // Assert — success feedback should appear
  await expect(profilePage.successMessage).toBeVisible();

  // Verify the input fields reflect the new values
  await expect(profilePage.firstNameInput).toHaveValue("Jane");
  await expect(profilePage.lastNameInput).toHaveValue("Tester");
});

// ---------------------------------------------------------------------------
// Test 7: Theme toggle using SettingsPage
// ---------------------------------------------------------------------------
test("should toggle the theme between light and dark using SettingsPage", async ({
  loginPage,
  settingsPage,
}) => {
  // Arrange
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");
  await settingsPage.goto();

  // Act — record current theme, then toggle
  const initialTheme = await settingsPage.getCurrentTheme();
  await settingsPage.toggleTheme();

  // Assert — theme must have changed
  const newTheme = await settingsPage.getCurrentTheme();
  expect(newTheme).not.toBe(initialTheme);

  // Toggle back to restore original state (good test hygiene)
  await settingsPage.toggleTheme();
  expect(await settingsPage.getCurrentTheme()).toBe(initialTheme);
});

// ---------------------------------------------------------------------------
// Test 8: Multiple page objects in one test (full user journey)
// ---------------------------------------------------------------------------
test("should complete a full journey: login → create task → verify on dashboard", async ({
  loginPage,
  dashboardPage,
}) => {
  /**
   * This test demonstrates how page objects compose naturally to describe
   * an end-to-end user journey without any selector noise in the test body.
   */

  // Arrange
  await loginPage.goto();

  // Act — Step 1: authenticate
  await loginPage.loginAndExpectDashboard("user", "user123");

  // Act — Step 2: create a task
  const taskTitle = `Journey Task ${Date.now()}`;
  await dashboardPage.createTask(taskTitle, "Full journey test", "low");

  // Act — Step 3: verify the task appears in the "All" tab
  await dashboardPage.switchTab("all");
  const taskLocator = dashboardPage.getTaskByTitle(taskTitle);

  // Assert
  await expect(taskLocator).toBeVisible();

  // Act — Step 4: filter by priority and verify
  await dashboardPage.filterByPriority("low");
  await expect(taskLocator).toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 9: Page object reuse across scenarios — delete a task
// ---------------------------------------------------------------------------
test("should delete a task using the DashboardPage deleteTask method", async ({
  loginPage,
  dashboardPage,
}) => {
  /**
   * Demonstrates that DashboardPage.deleteTask() encapsulates the
   * click-delete → confirm-dialog flow so tests stay clean.
   */

  // Arrange — create a task to delete
  await loginPage.goto();
  await loginPage.loginAndExpectDashboard("user", "user123");
  const taskTitle = `Delete Me ${Date.now()}`;
  await dashboardPage.createTask(taskTitle);

  // Verify it exists before deletion
  await expect(dashboardPage.getTaskByTitle(taskTitle)).toBeVisible();

  // Act
  await dashboardPage.deleteTask(taskTitle);

  // Assert — the task must no longer appear in the list
  await expect(dashboardPage.getTaskByTitle(taskTitle)).not.toBeVisible();
});

// ---------------------------------------------------------------------------
// Test 10: Fixture composition — authenticatedPage + DashboardPage
// ---------------------------------------------------------------------------
test("should use authenticatedPage fixture with DashboardPage for faster test setup", async ({
  authenticatedPage,
}) => {
  /**
   * The `authenticatedPage` fixture restores saved auth state — no login
   * round-trip occurs. We create a DashboardPage from the provided page
   * directly, showing how to combine fixtures with page objects.
   *
   * This pattern is especially valuable when:
   *   • The login flow itself is already tested (Module 1)
   *   • You want faster tests that focus on the dashboard feature
   */

  // Arrange — authenticatedPage is already on /dashboard
  const dashboardPage = new DashboardPage(authenticatedPage);
  await dashboardPage.waitForTasksLoaded();

  // Act — interact with the dashboard directly (no login step)
  const taskTitle = `Fast Setup Task ${Date.now()}`;
  await dashboardPage.createTask(taskTitle);

  // Assert
  await expect(dashboardPage.getTaskByTitle(taskTitle)).toBeVisible();
});
