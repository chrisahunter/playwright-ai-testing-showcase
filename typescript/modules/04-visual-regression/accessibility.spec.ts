/**
 * Module 4: Accessibility Testing with axe-core
 *
 * Automated accessibility testing catches violations of WCAG (Web Content
 * Accessibility Guidelines) 2.1 standards. axe-core is the industry-standard
 * open-source accessibility engine, and @axe-core/playwright integrates it
 * seamlessly into Playwright tests.
 *
 * Important: Automated tools catch ~30-40% of accessibility issues. Always
 * supplement with manual testing (keyboard navigation, screen reader testing).
 *
 * Install: npm install --save-dev @axe-core/playwright
 *
 * Run: npx playwright test accessibility.spec.ts
 */

import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Represents a single axe accessibility violation for clearer test output. */
interface ViolationSummary {
  id: string;
  impact: string | null | undefined;
  description: string;
  nodes: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Summarizes axe violations into a readable format for test failure messages.
 * Without this, failure output is a deeply nested JSON blob that's hard to parse.
 */
function summarizeViolations(violations: import('axe-core').Result[]): ViolationSummary[] {
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    description: v.description,
    nodes: v.nodes.length,
  }));
}

/** Log in as a standard user and return to the dashboard. */
async function loginAsUser(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('username-input').fill('user');
  await page.getByTestId('password-input').fill('user123');
  await page.getByTestId('login-button').click();
  await page.waitForURL('**/dashboard');
  await page.getByTestId('task-list').waitFor({ state: 'visible' });
}

// ---------------------------------------------------------------------------
// axe Configuration
// ---------------------------------------------------------------------------

/**
 * Shared axe configuration used across tests.
 *
 * - wcag21aa: Enable WCAG 2.1 Level AA rules (the legal standard in most jurisdictions)
 * - best-practice: Also check for accessibility best practices beyond strict requirements
 *
 * Disable rules selectively only when you have a documented reason — disabling
 * a rule hides violations rather than fixing them.
 */
const AXE_CONFIG = {
  runOnly: {
    type: 'tag' as const,
    values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'],
  },
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test.describe('Accessibility: Page-Level Audits', () => {
  /**
   * Test 1: Login page has no accessibility violations
   *
   * The login page is the entry point for all users. Any accessibility barrier
   * here prevents users with disabilities from using the application at all.
   * This test runs the full WCAG 2.1 AA rule set against the page.
   */
  test('login page has no WCAG 2.1 AA violations', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    // Provide a human-readable violation summary in the failure message
    expect(
      results.violations,
      `Found ${results.violations.length} accessibility violations:\n` +
        JSON.stringify(summarizeViolations(results.violations), null, 2)
    ).toHaveLength(0);
  });

  /**
   * Test 2: Dashboard has no accessibility violations
   *
   * The dashboard is the most feature-rich page and therefore the most likely
   * to have accessibility issues. Dynamic content, complex widgets, and data
   * tables all have specific WCAG requirements.
   */
  test('dashboard has no WCAG 2.1 AA violations', async ({ page }) => {
    await loginAsUser(page);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      // Exclude third-party iframes if they are not under your control
      .exclude('[data-testid="external-iframe"]')
      .analyze();

    expect(
      results.violations,
      `Dashboard violations:\n` +
        JSON.stringify(summarizeViolations(results.violations), null, 2)
    ).toHaveLength(0);
  });
});

test.describe('Accessibility: Keyboard Navigation', () => {
  /**
   * Test 3: Navigation is keyboard-accessible with correct Tab order
   *
   * All interactive elements must be reachable via keyboard (Tab key) and
   * must have a visible focus indicator. This test verifies that Tab order
   * follows the logical reading order and that focus is always visible.
   *
   * WCAG criterion: 2.1.1 Keyboard (Level A), 2.4.3 Focus Order (Level A)
   */
  test('navigation links are reachable and focusable via keyboard', async ({ page }) => {
    await loginAsUser(page);

    // Start at the top of the page
    await page.keyboard.press('Tab');

    // Collect the sequence of focused elements to verify Tab order
    const focusedElements: string[] = [];
    const maxTabPresses = 20; // Limit iterations to avoid infinite loops

    for (let i = 0; i < maxTabPresses; i++) {
      const focusedTestId = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return el?.getAttribute('data-testid') || el?.tagName || null;
      });

      if (focusedTestId) {
        focusedElements.push(focusedTestId);
      }

      // Check that the focused element has a visible focus ring
      const hasFocusVisible = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (!el) return false;
        const style = window.getComputedStyle(el);
        // A visible outline or box-shadow indicates a focus indicator is present
        return (
          style.outlineWidth !== '0px' ||
          style.boxShadow !== 'none' ||
          el.matches(':focus-visible')
        );
      });

      expect(
        hasFocusVisible,
        `Element "${focusedTestId}" lacks a visible focus indicator`
      ).toBe(true);

      await page.keyboard.press('Tab');
    }

    // Verify key navigation elements appear in the Tab order
    const navItems = ['nav-dashboard', 'nav-profile', 'nav-settings'];
    for (const navItem of navItems) {
      expect(
        focusedElements.some((el) => el.includes(navItem) || el.includes('nav')),
        `Navigation should be reachable via Tab key`
      ).toBeTruthy();
    }
  });

  /**
   * Test 4: All images have descriptive alt text
   *
   * Images without alt text are invisible to screen readers. Decorative images
   * should have alt="" (empty string, not absent) to tell screen readers to skip them.
   *
   * WCAG criterion: 1.1.1 Non-text Content (Level A)
   */
  test('all images have appropriate alt text', async ({ page }) => {
    await loginAsUser(page);

    // Find all img elements on the page
    const images = page.locator('img');
    const imageCount = await images.count();

    const violatingImages: string[] = [];

    for (let i = 0; i < imageCount; i++) {
      const img = images.nth(i);
      const alt = await img.getAttribute('alt');
      const src = await img.getAttribute('src');
      const role = await img.getAttribute('role');

      // alt attribute must be present (even if empty for decorative images)
      // role="presentation" is an acceptable alternative for purely decorative images
      if (alt === null && role !== 'presentation') {
        violatingImages.push(src || `Image ${i + 1}`);
      }
    }

    expect(
      violatingImages,
      `These images are missing alt attributes: ${violatingImages.join(', ')}`
    ).toHaveLength(0);
  });
});

test.describe('Accessibility: WCAG 2.1 Compliance', () => {
  /**
   * Test 5: Color contrast meets WCAG 2.1 AA requirements
   *
   * Text must have sufficient contrast against its background:
   * - Normal text (< 18pt / < 14pt bold): 4.5:1 minimum
   * - Large text (≥ 18pt / ≥ 14pt bold): 3:1 minimum
   * - UI components and graphical objects: 3:1 minimum
   *
   * WCAG criterion: 1.4.3 Contrast (Minimum) (Level AA)
   */
  test('text color contrast meets WCAG 2.1 AA on login page', async ({ page }) => {
    await page.goto('/');

    // axe's 'color-contrast' rule checks contrast ratios automatically
    const results = await new AxeBuilder({ page })
      .withRules(['color-contrast'])
      .analyze();

    expect(
      results.violations,
      `Color contrast violations found:\n` +
        results.violations
          .map((v) => `  - ${v.id}: ${v.description} (${v.nodes.length} elements)`)
          .join('\n')
    ).toHaveLength(0);
  });

  /**
   * Test 6: Form inputs have associated labels
   *
   * Every form input must be programmatically associated with a label.
   * Relying on placeholder text alone is insufficient — placeholders disappear
   * when the user starts typing, and screen readers may not announce them.
   *
   * WCAG criterion: 1.3.1 Info and Relationships (Level A), 4.1.2 Name, Role, Value (Level A)
   */
  test('login form inputs have associated labels', async ({ page }) => {
    await page.goto('/');

    // Check that each input has an associated label element or aria-label
    const usernameInput = page.getByTestId('username-input');
    const passwordInput = page.getByTestId('password-input');

    // Method 1: Explicit label association via htmlFor / id
    const usernameId = await usernameInput.getAttribute('id');
    const passwordId = await passwordInput.getAttribute('id');

    if (usernameId) {
      const usernameLabel = page.locator(`label[for="${usernameId}"]`);
      const hasExplicitLabel = (await usernameLabel.count()) > 0;

      if (!hasExplicitLabel) {
        // Method 2: aria-label or aria-labelledby as acceptable alternatives
        const ariaLabel = await usernameInput.getAttribute('aria-label');
        const ariaLabelledBy = await usernameInput.getAttribute('aria-labelledby');
        expect(
          ariaLabel || ariaLabelledBy,
          'Username input must have an associated label, aria-label, or aria-labelledby'
        ).toBeTruthy();
      }
    }

    // Run axe specifically on label-related rules for a complete check
    const results = await new AxeBuilder({ page })
      .withRules(['label', 'label-title-only', 'label-content-name-mismatch'])
      .analyze();

    expect(
      results.violations,
      `Form label violations:\n` +
        JSON.stringify(summarizeViolations(results.violations), null, 2)
    ).toHaveLength(0);
  });

  /**
   * Test 7: Modal dialogs trap focus correctly
   *
   * When a modal dialog opens, keyboard focus must be trapped within the dialog.
   * Users should not be able to Tab behind the modal to interact with obscured content.
   * When the modal closes, focus must return to the element that triggered it.
   *
   * WCAG criterion: 2.1.2 No Keyboard Trap (Level A) — modals are the sanctioned exception
   * ARIA pattern: dialog role with aria-modal="true"
   */
  test('create task modal traps focus correctly', async ({ page }) => {
    await loginAsUser(page);

    // Record which element had focus before opening the modal
    const triggerButton = page.getByTestId('create-task-button');
    await triggerButton.focus();
    await triggerButton.click();

    const dialog = page.getByTestId('create-task-dialog');
    await dialog.waitFor({ state: 'visible' });

    // Verify the dialog has correct ARIA attributes
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');

    // Verify a label is associated with the dialog
    const hasAriaLabel =
      (await dialog.getAttribute('aria-label')) !== null ||
      (await dialog.getAttribute('aria-labelledby')) !== null;
    expect(hasAriaLabel, 'Dialog must have aria-label or aria-labelledby').toBe(true);

    // Tab through all focusable elements inside the dialog
    // Focus should cycle within the dialog, never escaping to background content
    const focusableSelectors = 'button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const dialogFocusableCount = await dialog.locator(focusableSelectors).count();

    for (let i = 0; i < dialogFocusableCount + 2; i++) {
      await page.keyboard.press('Tab');

      const focusIsInDialog = await page.evaluate(() => {
        const activeEl = document.activeElement;
        const dialogEl = document.querySelector('[data-testid="create-task-dialog"]');
        return dialogEl?.contains(activeEl) ?? false;
      });

      expect(focusIsInDialog, `Tab press ${i + 1}: focus escaped the dialog`).toBe(true);
    }

    // Close the modal with Escape and verify focus returns to trigger button
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });

    const focusReturnedToTrigger = await page.evaluate(() => {
      return document.activeElement?.getAttribute('data-testid') === 'create-task-button';
    });
    expect(
      focusReturnedToTrigger,
      'Focus should return to the trigger button after dialog closes'
    ).toBe(true);
  });

  /**
   * Test 8: ARIA landmark regions are properly used
   *
   * ARIA landmarks allow screen reader users to navigate directly to major
   * sections of a page. Every page should have a <main> landmark, and
   * navigation, complementary, and banner regions should be present where appropriate.
   *
   * WCAG criterion: 1.3.6 Identify Purpose (Level AAA), but landmark usage
   * is a WCAG 2.1 AA best practice and common audit finding.
   */
  test('dashboard has correct ARIA landmark structure', async ({ page }) => {
    await loginAsUser(page);

    // Check for required landmarks
    const landmarks = {
      main: page.locator('main, [role="main"]'),
      navigation: page.locator('nav, [role="navigation"]'),
      banner: page.locator('header, [role="banner"]'),
    };

    // <main> is required — there must be exactly one
    const mainCount = await landmarks.main.count();
    expect(mainCount, 'Page must have exactly one <main> landmark').toBe(1);

    // Navigation landmark must exist
    const navCount = await landmarks.navigation.count();
    expect(navCount, 'Page must have at least one <nav> landmark').toBeGreaterThanOrEqual(1);

    // Multiple navigation landmarks must have distinguishing aria-labels
    if (navCount > 1) {
      const navElements = landmarks.navigation;
      for (let i = 0; i < navCount; i++) {
        const nav = navElements.nth(i);
        const ariaLabel = await nav.getAttribute('aria-label');
        const ariaLabelledBy = await nav.getAttribute('aria-labelledby');
        expect(
          ariaLabel || ariaLabelledBy,
          `Navigation landmark ${i + 1} of ${navCount} must have aria-label to distinguish it from others`
        ).toBeTruthy();
      }
    }

    // Run axe landmark rules for a comprehensive check
    const results = await new AxeBuilder({ page })
      .withRules(['landmark-one-main', 'landmark-no-duplicate-main', 'region'])
      .analyze();

    expect(
      results.violations,
      `Landmark violations:\n` +
        JSON.stringify(summarizeViolations(results.violations), null, 2)
    ).toHaveLength(0);
  });
});
