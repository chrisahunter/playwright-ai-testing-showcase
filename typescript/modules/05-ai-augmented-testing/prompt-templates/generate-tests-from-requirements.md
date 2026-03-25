# Prompt Template: Generate Tests from Requirements or User Stories

Use this template when converting product requirements, user stories, or acceptance
criteria into Playwright test cases. This is one of the highest-value AI use cases —
bridging the gap between business requirements and automated tests.

---

## Template

```
You are a Senior SDET converting requirements into Playwright tests in TypeScript.

Convert the following requirements into a complete Playwright test file. 

FRAMEWORK:
- Playwright with TypeScript (@playwright/test)
- Page Objects are already defined — import them from '../../pages/'
- Base URL is configured in playwright.config.ts — use relative paths only

TEST STRUCTURE REQUIREMENTS:
- Use describe() blocks to group related tests
- Test names must follow the pattern: "[action] [expected outcome]"
  Example: "creating a task with a due date shows it in the task list"
- Include a beforeEach that handles test setup (login, navigation)
- Each test must be independent — no shared mutable state

WHAT TO COVER:
For each requirement, generate:
1. Happy path test (the main success scenario)
2. At least one edge case or boundary condition
3. One error/failure scenario where applicable

SELECTOR STRATEGY:
- Use data-testid attributes: page.getByTestId('element-name')
- For text-based queries: page.getByRole('button', { name: 'Save' })
- Never use CSS classes, IDs (unless they are data-testid), or XPath

ASSERTIONS:
- Use Playwright's web-first assertions (expect(locator).toBeVisible(), etc.)
- Assert the minimum that proves the behavior — don't over-assert
- Include negative assertions where the requirement implies something should NOT appear

APPLICATION CONTEXT:
[Brief description of the application]

AVAILABLE PAGE OBJECTS:
[List the page objects available and what they expose]

REQUIREMENTS / USER STORIES:
[Paste requirements here]
```

---

## Example Usage

**Input to Claude:**

```
[...full template above...]

APPLICATION CONTEXT:
A task management web app. Users can create, update, and delete tasks.
Tasks have: title (required), description (optional), status (pending/active/completed),
and due date (optional). Users must be logged in to manage tasks.

AVAILABLE PAGE OBJECTS:
- LoginPage: goto(), login(username, password), errorMessage, loginButton
- DashboardPage: createTask(title, desc), filterByStatus(status), searchTasks(query),
  taskList, createTaskButton, emptyState, taskCards

REQUIREMENTS / USER STORIES:
As a logged-in user, I want to create a new task so that I can track my work.

Acceptance Criteria:
- AC1: The "Create Task" button opens a modal dialog
- AC2: A task requires a title — submitting with an empty title shows a validation error
- AC3: Successfully creating a task closes the dialog and shows the new task in the list
- AC4: The new task displays the correct title and a "pending" status badge
- AC5: After creation, a success notification appears and auto-dismisses within 5 seconds
```

**Expected Claude Output:**

```typescript
import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/login-page';
import { DashboardPage } from '../../pages/dashboard-page';

test.describe('Task Creation', () => {
  let loginPage: LoginPage;
  let dashboardPage: DashboardPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    dashboardPage = new DashboardPage(page);
    await loginPage.goto();
    await loginPage.login('user', 'user123');
    await page.waitForURL('**/dashboard');
  });

  // AC1
  test('clicking create task button opens the creation dialog', async ({ page }) => {
    await dashboardPage.createTaskButton.click();
    await expect(page.getByTestId('create-task-dialog')).toBeVisible();
  });

  // AC2
  test('submitting empty title shows validation error and keeps dialog open', async ({ page }) => {
    await dashboardPage.createTaskButton.click();
    await page.getByTestId('save-task-button').click();
    await expect(page.getByTestId('task-title-error')).toBeVisible();
    await expect(page.getByTestId('create-task-dialog')).toBeVisible(); // stays open
  });

  // AC3 + AC4
  test('creating a valid task closes dialog and shows task with pending status', async ({ page }) => {
    const taskTitle = 'Buy groceries';
    await dashboardPage.createTask(taskTitle, 'Milk, eggs, bread');

    await expect(page.getByTestId('create-task-dialog')).not.toBeVisible();
    const newTask = page.getByTestId('task-card').filter({ hasText: taskTitle });
    await expect(newTask).toBeVisible();
    await expect(newTask.getByTestId('task-status-badge')).toContainText(/pending/i);
  });

  // AC5
  test('creating a task shows a success notification that auto-dismisses', async ({ page }) => {
    await dashboardPage.createTask('Temporary task', '');
    const toast = page.getByTestId('toast-notification');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText(/created|success/i);
    // Notification should disappear within 5 seconds
    await expect(toast).not.toBeVisible({ timeout: 6000 });
  });
});
```

---

## Variations for Different Requirement Formats

### For BDD-style Gherkin

Add this to the prompt:
```
The requirements are in Gherkin format. Map each scenario to a test() block.
Use the Gherkin scenario name as the test name. Ignore Given/When/Then
keywords — write idiomatic Playwright code, not BDD-style step functions.
```

### For API contracts / OpenAPI specs

Add this to the prompt:
```
The requirements are API endpoint contracts. Generate Playwright API tests
using request.get(), request.post(), etc. from APIRequestContext.
Test: response status codes, response body schema, and error responses.
```

### For visual/design requirements

Add this to the prompt:
```
Include visual regression assertions using toHaveScreenshot() where the
requirement specifies visual appearance. Use maxDiffPixelRatio: 0.01 and
mask any dynamic content regions.
```

---

## Tips for Better Results

1. **Provide acceptance criteria explicitly** — Vague requirements generate vague tests
2. **List available page objects** — Claude will use them correctly instead of duplicating code
3. **Specify your test data strategy** — "create test data via API in beforeAll" vs "use existing seed data"
4. **Ask for test IDs** — "Use the AC number in a comment above each test for traceability"
5. **Request negative tests explicitly** — "Also generate tests for the failure scenarios listed in AC2 and AC3"
