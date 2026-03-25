/**
 * Module 4: Visual Regression Testing — Screenshot Comparisons
 *
 * Demonstrates Playwright's built-in visual regression capabilities using
 * toHaveScreenshot(). Each test captures a screenshot and compares it against
 * a stored baseline, failing if the diff exceeds the configured threshold.
 *
 * FIRST RUN: Use --update-snapshots to create baselines
 *   npx playwright test visual-snapshots.spec.ts --update-snapshots
 *
 * SUBSEQUENT RUNS: Snapshots are compared automatically
 *   npx playwright test visual-snapshots.spec.ts
 */

import { test, expect, Page } from '@playwright/test';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Log in as a standard user and navigate to the dashboard. */
async function loginAsUser(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('username-input').fill('user');
  await page.getByTestId('password-input').fill('user123');
  await page.getByTestId('login-button').click();
  await page.waitForURL('**/dashboard');
  // Wait for the dashboard to fully render before capturing
  await page.getByTestId('task-list').waitFor({ state: 'visible' });
}

/** Log in as admin to access all features. */
async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('username-input').fill('admin');
  await page.getByTestId('password-input').fill('admin123');
  await page.getByTestId('login-button').click();
  await page.waitForURL('**/dashboard');
  await page.getByTestId('task-list').waitFor({ state: 'visible' });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test.describe('Visual Regression: Full-Page Snapshots', () => {
  /**
   * Test 1: Login page baseline
   *
   * The login page is ideal for visual regression because it has no dynamic
   * content — it should look identical on every run. We use a tight threshold
   * of 0.5% to catch even subtle layout regressions.
   */
  test('login page matches baseline', async ({ page }) => {
    await page.goto('/');

    // Wait for all fonts and images to load before capturing
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('login-page-full.png', {
      // 0.5% tolerance: login page has no dynamic content, so we can be strict.
      // Any difference here is likely a real regression.
      maxDiffPixelRatio: 0.005,
      // Capture the entire page, not just the visible viewport
      fullPage: true,
    });
  });

  /**
   * Test 2: Dashboard full-page baseline
   *
   * The dashboard has dynamic content (timestamps, task IDs) that must be
   * masked. We use a higher threshold because masked regions create consistent
   * filled boxes, but font rendering differences in dates can bleed slightly.
   */
  test('dashboard full page matches baseline', async ({ page }) => {
    await loginAsUser(page);

    // Allow any animated transitions to settle before capturing
    await page.waitForTimeout(500);

    await expect(page).toHaveScreenshot('dashboard-full.png', {
      fullPage: true,
      // Mask dynamic content so timestamps/IDs don't cause flaky failures
      mask: [
        page.locator('[data-testid="task-due-date"]'),
        page.locator('[data-testid="task-created-at"]'),
        page.locator('[data-testid="user-avatar"]'),
      ],
      // 2% tolerance: allows for minor anti-aliasing differences after masking
      maxDiffPixelRatio: 0.02,
    });
  });
});

test.describe('Visual Regression: Component Snapshots', () => {
  /**
   * Test 3: Individual task card component
   *
   * Scoping the screenshot to a single component has two advantages:
   * 1. The diff is easier to understand — you can see exactly which part changed
   * 2. The threshold can be tighter because fewer pixels = more precision
   */
  test('task card component matches baseline', async ({ page }) => {
    await loginAsUser(page);

    // Target the first task card specifically
    const taskCard = page.locator('[data-testid="task-card"]').first();
    await taskCard.waitFor({ state: 'visible' });

    await expect(taskCard).toHaveScreenshot('task-card-component.png', {
      // Mask the due date within the card; everything else should be stable
      mask: [taskCard.locator('[data-testid="task-due-date"]')],
      // Tight threshold for a small, isolated component
      maxDiffPixelRatio: 0.01,
    });
  });

  /**
   * Test 4: Navigation bar component
   *
   * The navigation bar is a shared component used across all pages. A visual
   * regression here would affect every page, so we test it in isolation with
   * a very tight threshold.
   */
  test('navigation bar matches baseline', async ({ page }) => {
    await loginAsUser(page);

    const navbar = page.locator('[data-testid="navbar"]');
    await navbar.waitFor({ state: 'visible' });

    await expect(navbar).toHaveScreenshot('navbar-component.png', {
      // The navbar has no dynamic content — strict tolerance is appropriate
      maxDiffPixelRatio: 0.005,
    });
  });
});

test.describe('Visual Regression: Masked Dynamic Content', () => {
  /**
   * Test 5: Dashboard with all dynamic regions masked
   *
   * This test demonstrates comprehensive masking — a production best practice
   * when testing pages with live data, user-specific content, or real-time updates.
   *
   * Strategy: mask aggressively, then tighten tolerances on what remains.
   */
  test('dashboard with masked dynamic content', async ({ page }) => {
    await loginAsAdmin(page);

    // Ensure all async data has loaded
    await page.getByTestId('task-list').waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('dashboard-masked.png', {
      fullPage: true,
      mask: [
        // Timestamps and dates change on every run
        page.locator('[data-testid="task-due-date"]'),
        page.locator('[data-testid="task-created-at"]'),
        page.locator('[data-testid="last-login-time"]'),
        // User-specific content
        page.locator('[data-testid="user-avatar"]'),
        page.locator('[data-testid="welcome-message"]'),
        // Notification counts can change
        page.locator('[data-testid="notification-badge"]'),
      ],
      // After masking, 2% tolerance covers remaining rendering differences
      maxDiffPixelRatio: 0.02,
    });
  });
});

test.describe('Visual Regression: Responsive Breakpoints', () => {
  /**
   * Test 6: Responsive comparison — desktop vs. mobile viewport
   *
   * Captures the same page at two viewport sizes to verify that responsive
   * layouts render correctly. We run these as separate named snapshots so
   * both baselines live in the __snapshots__ directory.
   */
  test('login page renders correctly on mobile viewport', async ({ page }) => {
    // Override viewport to simulate a mobile device (iPhone SE dimensions)
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('login-page-mobile.png', {
      maxDiffPixelRatio: 0.01,
      fullPage: true,
    });
  });

  test('login page renders correctly on desktop viewport', async ({ page }) => {
    // Standard desktop width
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('login-page-desktop.png', {
      maxDiffPixelRatio: 0.005,
      fullPage: true,
    });
  });
});

test.describe('Visual Regression: Theme Comparisons', () => {
  /**
   * Test 7: Dark theme vs. light theme
   *
   * Theme switching is a common source of visual regressions — a single
   * CSS variable change can ripple across the entire UI. We capture both
   * states to maintain visual parity between themes.
   */
  test('settings page matches baseline in light theme', async ({ page }) => {
    await loginAsUser(page);
    await page.goto('/settings');

    // Ensure light theme is active
    const body = page.locator('body');
    const currentTheme = await body.getAttribute('data-theme');
    if (currentTheme === 'dark') {
      // Toggle to light via the theme switch
      await page.getByTestId('theme-toggle').click();
      await page.waitForTimeout(300); // Allow CSS transitions to complete
    }

    await expect(page).toHaveScreenshot('settings-light-theme.png', {
      maxDiffPixelRatio: 0.01,
      fullPage: true,
    });
  });

  test('settings page matches baseline in dark theme', async ({ page }) => {
    await loginAsUser(page);
    await page.goto('/settings');

    // Ensure dark theme is active
    const body = page.locator('body');
    const currentTheme = await body.getAttribute('data-theme');
    if (currentTheme !== 'dark') {
      await page.getByTestId('theme-toggle').click();
      await page.waitForTimeout(300); // Allow CSS transitions to complete
    }

    await expect(page).toHaveScreenshot('settings-dark-theme.png', {
      // Slightly higher threshold for dark theme: dark backgrounds amplify
      // sub-pixel anti-aliasing differences more than light backgrounds
      maxDiffPixelRatio: 0.02,
      fullPage: true,
    });
  });
});

test.describe('Visual Regression: Interaction States', () => {
  /**
   * Test 8: Screenshot after opening the "Create Task" dialog
   *
   * Testing interaction states — dialogs, dropdowns, tooltips, hover effects —
   * is where visual regression provides unique value over functional tests.
   * A functional test verifies that the dialog *exists*; a visual test verifies
   * that it *looks right*.
   */
  test('create task dialog matches baseline when open', async ({ page }) => {
    await loginAsUser(page);

    // Trigger the create task dialog
    await page.getByTestId('create-task-button').click();

    // Wait for the dialog to fully render (including any open animations)
    const dialog = page.getByTestId('create-task-dialog');
    await dialog.waitFor({ state: 'visible' });
    // Brief pause for CSS animations (e.g., fade-in, slide-in) to complete
    await page.waitForTimeout(300);

    // Capture just the dialog to avoid background interference
    await expect(dialog).toHaveScreenshot('create-task-dialog-open.png', {
      maxDiffPixelRatio: 0.01,
    });
  });
});
