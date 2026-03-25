# Prompt Template: Convert Manual Test Cases to Playwright

Use this template to convert test cases from spreadsheets, Confluence pages, Jira,
or TestRail into automated Playwright tests. This is a high-leverage task — a single
prompt can convert dozens of test cases at once.

---

## Template

```
You are a Senior SDET automating a manual QA test suite. Convert the following
manual test cases to Playwright tests in TypeScript.

FRAMEWORK:
- Playwright with TypeScript (@playwright/test)
- Test runner: @playwright/test

CONVERSION RULES:
1. Each test case becomes a single test() block
2. Use the test case NAME as the test description (keep it descriptive)
3. Map each test step to Playwright actions:
   - "Navigate to X" → await page.goto('/x')
   - "Click [button]" → await page.getByTestId('button-testid').click()
   - "Enter [text] in [field]" → await page.getByTestId('field-testid').fill('text')
   - "Verify [element] shows [text]" → await expect(locator).toHaveText('text')
   - "Verify page is [URL]" → await expect(page).toHaveURL(/url-pattern/)
4. Replace manual "wait for page to load" steps with proper Playwright wait strategies
5. Map "Preconditions" to a beforeEach block (or test.use() for auth state)
6. Add error handling for known unstable steps

SELECTOR STRATEGY:
- Assume all interactive elements have data-testid attributes
- Derive testid names from the element labels: "Save" button → data-testid="save-button"
- For elements likely to be dynamic, add an explicit wait before interacting

APPLICATION URL: [base URL]
APPLICATION DESCRIPTION: [brief description]

PRECONDITION NOTES:
[Any global setup that applies to all test cases below]

TEST CASES:
[Paste test cases here]
```

---

## Example Usage

**Input to Claude:**

```
[...full template above...]

APPLICATION URL: http://localhost:3000
APPLICATION DESCRIPTION: Task management app. Login at /, dashboard at /dashboard.

PRECONDITION NOTES:
All test cases below require the user to be logged in as "user" / "user123" unless
otherwise noted. Tasks are pre-seeded in the test database.

TEST CASES:

---
Test Case ID: TC-101
Test Case Name: Create a new task with all fields filled in
Priority: High
Preconditions: User is logged in on the dashboard

Steps:
1. Click the "Create Task" button
2. In the dialog, enter "Complete Q3 report" in the Title field
3. Enter "Include revenue forecasts and market analysis" in the Description field
4. Select "2025-12-31" in the Due Date field
5. Click the "Save" button

Expected Result:
- Dialog closes
- New task "Complete Q3 report" appears in the task list
- Task shows "Pending" status badge
- Success toast notification appears
---

Test Case ID: TC-102
Test Case Name: Delete a task with confirmation
Priority: High
Preconditions: User is logged in. At least one task exists.

Steps:
1. Click the delete icon on the first task in the list
2. A confirmation dialog appears asking "Are you sure you want to delete this task?"
3. Click the "Confirm" button

Expected Result:
- Confirmation dialog closes
- Task is removed from the list
- Success toast "Task deleted" appears
---

Test Case ID: TC-103
Test Case Name: Cannot delete tasks as read-only user
Priority: Medium
Preconditions: User is logged in as "readonly" / "readonly123"

Steps:
1. Navigate to the dashboard
2. Observe the task list

Expected Result:
- Delete icons are not visible on task cards
- Only view actions are available
---
```

**Expected Claude Output:**

```typescript
import { test, expect } from '@playwright/test';

async function loginAsUser(page: any, username = 'user', password = 'user123') {
  await page.goto('/');
  await page.getByTestId('username-input').fill(username);
  await page.getByTestId('password-input').fill(password);
  await page.getByTestId('login-button').click();
  await page.waitForURL('**/dashboard');
}

test.describe('TC-101 to TC-103: Task Management Manual Test Conversions', () => {
  
  // TC-101
  test('TC-101: create a new task with all fields filled in', async ({ page }) => {
    await loginAsUser(page);

    await page.getByTestId('create-task-button').click();
    
    const dialog = page.getByTestId('create-task-dialog');
    await dialog.waitFor({ state: 'visible' });
    
    await page.getByTestId('task-title-input').fill('Complete Q3 report');
    await page.getByTestId('task-description-input').fill(
      'Include revenue forecasts and market analysis'
    );
    await page.getByTestId('task-due-date-input').fill('2025-12-31');
    await page.getByTestId('save-task-button').click();

    // Expected: dialog closes
    await expect(dialog).not.toBeVisible();

    // Expected: new task appears in list with correct title and status
    const newTask = page.getByTestId('task-card').filter({ hasText: 'Complete Q3 report' });
    await expect(newTask).toBeVisible();
    await expect(newTask.getByTestId('task-status-badge')).toContainText(/pending/i);

    // Expected: success toast appears
    await expect(page.getByTestId('toast-notification')).toBeVisible();
  });

  // TC-102
  test('TC-102: delete a task with confirmation dialog', async ({ page }) => {
    await loginAsUser(page);

    const firstTask = page.getByTestId('task-card').first();
    await firstTask.waitFor({ state: 'visible' });
    
    // Get task title for post-deletion assertion
    const taskTitle = await firstTask.getByTestId('task-title').textContent();

    await firstTask.getByTestId('delete-task-button').click();

    // Confirmation dialog appears
    const confirmDialog = page.getByTestId('confirm-dialog');
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog).toContainText(/are you sure.*delete/i);

    await page.getByTestId('confirm-delete-button').click();

    // Dialog closes and task is removed
    await expect(confirmDialog).not.toBeVisible();
    await expect(page.getByTestId('task-card').filter({ hasText: taskTitle! })).not.toBeVisible();
    await expect(page.getByTestId('toast-notification')).toContainText(/deleted/i);
  });

  // TC-103
  test('TC-103: read-only user cannot see delete actions on tasks', async ({ page }) => {
    await loginAsUser(page, 'readonly', 'readonly123');

    const taskCards = page.getByTestId('task-card');
    await taskCards.first().waitFor({ state: 'visible' });

    const taskCount = await taskCards.count();
    for (let i = 0; i < taskCount; i++) {
      await expect(taskCards.nth(i).getByTestId('delete-task-button')).not.toBeVisible();
    }
  });
});
```

---

## Handling Common Manual Test Patterns

| Manual step | Playwright equivalent |
|---|---|
| "Refresh the page" | `await page.reload()` |
| "Wait for page to load" | `await page.waitForLoadState('networkidle')` |
| "Open a new tab" | `const newPage = await context.newPage()` |
| "Press Enter" | `await page.keyboard.press('Enter')` |
| "Hover over element" | `await locator.hover()` |
| "Scroll down to see" | `await locator.scrollIntoViewIfNeeded()` |
| "Take a screenshot" | `await page.screenshot({ path: 'evidence.png' })` |
| "Verify element is red" | `await expect(locator).toHaveCSS('color', 'rgb(255, 0, 0)')` |
| "Log out" | Click logout button + `await page.waitForURL('/')` |

---

## Tips for Better Results

1. **Batch convert** — Paste 10-20 test cases at once; Claude handles volume well
2. **Include test IDs** — Preserves traceability back to your test management tool
3. **Note the test data** — "TC-105 requires 3 tasks in 'completed' status" helps Claude
   generate the right beforeEach setup
4. **Ask for data-driven variants** — "Also generate a parameterized version of TC-101
   that runs with 5 different title lengths"
5. **Review selector assumptions** — Claude will guess data-testid names from element
   labels; verify these match your actual HTML before committing
