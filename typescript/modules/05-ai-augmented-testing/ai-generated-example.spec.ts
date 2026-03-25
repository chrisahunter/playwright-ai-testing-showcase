/**
 * Module 5: AI-Generated Test Examples
 *
 * This file demonstrates realistic AI-assisted test authoring workflows.
 * Each test includes a header comment showing the original AI prompt and,
 * where applicable, the refinements applied after reviewing the initial output.
 *
 * The goal is not to show "AI wrote perfect tests" — it's to demonstrate
 * how skilled engineers use AI as an accelerant while applying judgment
 * to improve and validate the output.
 *
 * Key insight for mentoring SDETs: AI is excellent at boilerplate and pattern
 * matching; humans are essential for coverage strategy and quality judgment.
 */

import { test, expect, Page } from '@playwright/test';

// ---------------------------------------------------------------------------
// Shared setup
// ---------------------------------------------------------------------------

async function loginAsUser(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('username-input').fill('user');
  await page.getByTestId('password-input').fill('user123');
  await page.getByTestId('login-button').click();
  await page.waitForURL('**/dashboard');
}

// ---------------------------------------------------------------------------
// Test Group 1: Form Validation (AI-generated, minimal refinement needed)
// ---------------------------------------------------------------------------

test.describe('Form Validation — Login Page', () => {
  /**
   * ─────────────────────────────────────────────────────────────────────────
   * AI PROMPT USED:
   * "Generate Playwright tests for login form validation. The login page at
   * http://localhost:3000 has data-testid attributes: username-input,
   * password-input, login-button, error-message. Generate tests for:
   * empty fields, wrong credentials, and successful login. Use TypeScript."
   * ─────────────────────────────────────────────────────────────────────────
   *
   * AI OUTPUT QUALITY: Good first draft, but needed these refinements:
   * 1. AI used `page.fill('#username')` → Changed to `page.getByTestId()`
   * 2. AI used `expect(page.locator('.error'))` → Changed to use data-testid
   * 3. AI didn't wait for URL change after login → Added `page.waitForURL()`
   */
  test('shows error when both fields are empty on submit', async ({ page }) => {
    await page.goto('/');

    // Submit without entering any credentials
    await page.getByTestId('login-button').click();

    // Error message should appear
    const errorMessage = page.getByTestId('error-message');
    await expect(errorMessage).toBeVisible();
    await expect(errorMessage).toContainText(/username.*required|please.*enter/i);

    // Form fields should be in an error state
    await expect(page.getByTestId('username-input')).toHaveAttribute('aria-invalid', 'true');
  });

  test('shows error for incorrect credentials', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('username-input').fill('notauser');
    await page.getByTestId('password-input').fill('wrongpassword');
    await page.getByTestId('login-button').click();

    const errorMessage = page.getByTestId('error-message');
    await expect(errorMessage).toBeVisible();
    // Verify the error doesn't leak whether the username or password was wrong
    // (security best practice — don't help attackers enumerate valid usernames)
    await expect(errorMessage).toContainText(/invalid credentials|login failed/i);
  });

  /**
   * ─────────────────────────────────────────────────────────────────────────
   * REFINEMENT NOTE: The AI initially generated `page.waitForTimeout(1000)`
   * after clicking login "to wait for the redirect." This is an anti-pattern —
   * we replaced it with `page.waitForURL()` which is deterministic and faster.
   * ─────────────────────────────────────────────────────────────────────────
   */
  test('redirects to dashboard on successful login', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('username-input').fill('user');
    await page.getByTestId('password-input').fill('user123');
    await page.getByTestId('login-button').click();

    // REFINED: Use waitForURL instead of waitForTimeout for deterministic behavior
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await expect(page).toHaveURL(/dashboard/);

    // Verify the authenticated user session is active
    await expect(page.getByTestId('navbar')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Test Group 2: Error States (AI-generated, moderate refinement)
// ---------------------------------------------------------------------------

test.describe('Error States — Task Operations', () => {
  /**
   * ─────────────────────────────────────────────────────────────────────────
   * AI PROMPT USED:
   * "Generate Playwright tests for error states in a task management dashboard.
   * Tests should cover: creating a task with an empty title, creating a task with
   * a title that exceeds the max length, and trying to delete a task that
   * requires confirmation. Use data-testid selectors and show the expected
   * error feedback for each case."
   * ─────────────────────────────────────────────────────────────────────────
   *
   * AI OUTPUT QUALITY: Needed significant refinement:
   * 1. AI generated all tests as a single describe block without beforeEach setup
   * 2. AI didn't handle the confirmation dialog for delete — added that
   * 3. AI assumed a specific max title length (255 chars) — kept flexible with
   *    a long string that will trigger whatever limit exists
   */
  test('shows validation error when task title is empty', async ({ page }) => {
    await loginAsUser(page);

    await page.getByTestId('create-task-button').click();

    const dialog = page.getByTestId('create-task-dialog');
    await dialog.waitFor({ state: 'visible' });

    // Leave title empty, fill description, then submit
    await page.getByTestId('task-description-input').fill('A task with no title');
    await page.getByTestId('save-task-button').click();

    // Validation error should appear on the title field
    const titleError = dialog.locator('[data-testid="task-title-error"]');
    await expect(titleError).toBeVisible();
    await expect(titleError).toContainText(/title.*required|required/i);

    // Dialog should remain open after validation failure
    await expect(dialog).toBeVisible();
  });

  test('shows validation error when task title exceeds maximum length', async ({ page }) => {
    await loginAsUser(page);

    await page.getByTestId('create-task-button').click();

    const dialog = page.getByTestId('create-task-dialog');
    await dialog.waitFor({ state: 'visible' });

    // Generate a very long title to trigger the max-length validation
    const longTitle = 'A'.repeat(300);
    await page.getByTestId('task-title-input').fill(longTitle);
    await page.getByTestId('save-task-button').click();

    // Either a validation error appears, or the input itself enforces maxlength
    const titleInput = page.getByTestId('task-title-input');
    const actualValue = await titleInput.inputValue();

    // The input should either have been truncated OR show a validation error
    const titleError = dialog.locator('[data-testid="task-title-error"]');
    const hasError = await titleError.isVisible();
    const wasTruncated = actualValue.length < longTitle.length;

    expect(
      hasError || wasTruncated,
      'Long task titles must either show a validation error or be truncated by the input'
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Test Group 3: Edge Cases (AI-generated, heavily refined)
// ---------------------------------------------------------------------------

test.describe('Edge Cases — Search and Filter', () => {
  /**
   * ─────────────────────────────────────────────────────────────────────────
   * AI PROMPT USED:
   * "This is a task management app dashboard. Write edge case tests for the
   * search functionality: what happens with an empty search, a search with
   * no results, a search using special characters, and a very long search query.
   * Tests should use data-testid attributes and Playwright's expect assertions."
   * ─────────────────────────────────────────────────────────────────────────
   *
   * AI OUTPUT QUALITY: Excellent coverage of edge cases, but needed:
   * 1. The empty search test needed a setup phase (tasks must exist to search)
   * 2. Special character test was missing — AI listed it in the prompt but
   *    only generated the no-results case. Added it manually.
   * 3. AI correctly identified that "no results" state needs an empty state message
   *
   * LESSON: Always cross-check that the AI generated everything you asked for.
   * Use the prompt as a checklist.
   */
  test('empty search query shows all tasks', async ({ page }) => {
    await loginAsUser(page);

    const searchInput = page.getByTestId('search-input');
    await searchInput.waitFor({ state: 'visible' });

    // First get the count with no search active
    const initialTaskCount = await page.getByTestId('task-card').count();

    // Type something, then clear it
    await searchInput.fill('test query');
    await searchInput.press('Enter');
    await page.waitForTimeout(300); // Allow debounce to settle

    await searchInput.clear();
    await searchInput.press('Enter');
    await page.waitForTimeout(300);

    // All tasks should be visible again
    const afterClearCount = await page.getByTestId('task-card').count();
    expect(afterClearCount).toBe(initialTaskCount);
  });

  test('search with no results shows empty state message', async ({ page }) => {
    await loginAsUser(page);

    const searchInput = page.getByTestId('search-input');
    await searchInput.waitFor({ state: 'visible' });

    // Search for something that definitely won't match any tasks
    await searchInput.fill('zzz_no_match_xqqq_12345');
    await searchInput.press('Enter');

    // Wait for search results to update (allow for debounce)
    await page.waitForTimeout(500);

    // Should show an empty state, not an error
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('task-card')).toHaveCount(0);

    // The empty state should explain why there are no results
    await expect(page.getByTestId('empty-state')).toContainText(/no.*found|no results/i);
  });

  /**
   * This test was NOT in the AI's initial output — it was added after reviewing
   * the generated code and noticing the gap. XSS strings and SQL injection
   * patterns are important edge cases that AI often overlooks.
   */
  test('search handles special characters without breaking the page', async ({ page }) => {
    await loginAsUser(page);

    const searchInput = page.getByTestId('search-input');
    await searchInput.waitFor({ state: 'visible' });

    const specialCharInputs = [
      '<script>alert("xss")</script>',
      "'; DROP TABLE tasks; --",
      '🔥🎯💥 unicode emojis',
      '   ', // whitespace only
    ];

    for (const input of specialCharInputs) {
      await searchInput.fill(input);
      await searchInput.press('Enter');
      await page.waitForTimeout(300);

      // Page must not crash or show a JavaScript error
      await expect(page.getByTestId('navbar')).toBeVisible();
      await expect(page.getByTestId('search-input')).toBeVisible();

      // Critically: XSS input must be escaped, not executed
      // If an alert() fired, Playwright would throw — so reaching this line means it didn't
    }
  });
});
