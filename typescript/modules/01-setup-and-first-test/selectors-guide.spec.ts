/**
 * Module 1 — Selector Strategies Guide
 *
 * Playwright offers many ways to locate elements on a page.
 * Choosing the right strategy makes tests resilient to UI changes.
 *
 * Priority order (most to least recommended):
 *
 *   1. data-testid          — explicit, stable, immune to copy changes
 *   2. Role-based (ARIA)    — accessibility-aware, semantically meaningful
 *   3. Text content         — readable but breaks if copy changes
 *   4. Label association    — great for form fields without testid
 *   5. CSS selectors        — last resort for structural targeting
 *   6. XPath               — avoid unless CSS/roles can't reach it
 *
 * Each test below demonstrates one strategy and explains when to use it.
 */

import { test, expect } from "@playwright/test";

// ---------------------------------------------------------------------------
// 1. data-testid selectors (RECOMMENDED default)
// ---------------------------------------------------------------------------
test("should locate elements using data-testid attributes", async ({ page }) => {
  /**
   * WHEN TO USE:
   *   Always prefer data-testid when you control the codebase.
   *   They are stable, refactor-safe, and communicate intent to other developers.
   *   The convention is to add data-testid="<meaningful-name>" to every
   *   interactive element before writing tests — not after.
   *
   * WHEN TO AVOID:
   *   Third-party widgets or legacy HTML you cannot modify.
   */

  // Arrange
  await page.goto("/");

  // Act + Assert — each locator retries until the element appears
  // `getByTestId` is syntactic sugar for `page.locator('[data-testid="..."]')`
  await expect(page.getByTestId("username-input")).toBeVisible();
  await expect(page.getByTestId("password-input")).toBeVisible();
  await expect(page.getByTestId("login-button")).toBeVisible();
  await expect(page.getByTestId("remember-me-checkbox")).toBeVisible();
  await expect(page.getByTestId("login-form")).toBeVisible();
});

// ---------------------------------------------------------------------------
// 2. Role-based selectors (ARIA roles)
// ---------------------------------------------------------------------------
test("should locate elements using ARIA role selectors", async ({ page }) => {
  /**
   * WHEN TO USE:
   *   When you want to test accessibility compliance as part of your test,
   *   or when elements have clear ARIA roles (buttons, headings, textboxes).
   *   Role-based selectors align with how assistive technologies navigate the page.
   *   They also survive style/class changes because roles come from semantics.
   *
   * WHEN TO AVOID:
   *   Multiple elements share the same role (e.g., many <button>s).
   *   In that case, combine role + name: getByRole('button', { name: 'Login' }).
   */

  // Arrange
  await page.goto("/");

  // Act + Assert
  // Locate the submit button by role. The `name` option matches the accessible
  // name — typically the button's visible label text or aria-label.
  const submitButton = page.getByRole("button", { name: /login/i });
  await expect(submitButton).toBeVisible();
  await expect(submitButton).toBeEnabled();

  // Locate text inputs by their ARIA role
  const usernameField = page.getByRole("textbox", { name: /username/i });
  await expect(usernameField).toBeVisible();

  // Headings are naturally role="heading"
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
});

// ---------------------------------------------------------------------------
// 3. Text content selectors
// ---------------------------------------------------------------------------
test("should locate elements using visible text content", async ({ page }) => {
  /**
   * WHEN TO USE:
   *   End-to-end tests that validate the exact copy displayed to users.
   *   Marketing pages, onboarding flows, help text — where the wording itself
   *   is part of the acceptance criteria.
   *
   * WHEN TO AVOID:
   *   Frequently changing copy, internationalised (i18n) apps, or when the
   *   text is dynamically generated. A copy update will break the test even
   *   if the feature still works — this can be a false negative.
   *   Use { exact: false } (the default) or a regex for partial matching.
   */

  // Arrange
  await page.goto("/");

  // Act + Assert
  // Exact text match (case-sensitive)
  await expect(page.getByText("Remember me", { exact: true })).toBeVisible();

  // Partial / regex match — more resilient to small wording changes
  await expect(page.getByText(/sign in/i)).toBeVisible();

  // Navigate to dashboard to check dynamic text
  await page.getByTestId("username-input").fill("user");
  await page.getByTestId("password-input").fill("user123");
  await page.getByTestId("login-button").click();
  await expect(page).toHaveURL(/\/dashboard/);

  await expect(page.getByText(/welcome/i)).toBeVisible();
});

// ---------------------------------------------------------------------------
// 4. Label-based selectors (for form fields)
// ---------------------------------------------------------------------------
test("should locate form fields using their associated label text", async ({
  page,
}) => {
  /**
   * WHEN TO USE:
   *   Form inputs that have a <label> element properly associated via
   *   `for`/`id` or wrapping. This is the most user-centric approach for
   *   forms: it mirrors how a real user (or screen reader) identifies fields.
   *
   * WHEN TO AVOID:
   *   Inputs without labels (an accessibility problem in itself), or when
   *   multiple fields share the same label.
   */

  // Arrange
  await page.goto("/");

  // Act — `getByLabel` finds the input associated with the given label text
  const usernameInput = page.getByLabel(/username/i);
  const passwordInput = page.getByLabel(/password/i);

  // Assert
  await expect(usernameInput).toBeVisible();
  await expect(passwordInput).toBeVisible();

  // Confirm we can type into the located inputs
  await usernameInput.fill("user");
  await passwordInput.fill("user123");
  await expect(usernameInput).toHaveValue("user");
  await expect(passwordInput).toHaveValue("user123");
});

// ---------------------------------------------------------------------------
// 5. CSS selectors (for edge cases)
// ---------------------------------------------------------------------------
test("should locate elements using CSS selectors as a fallback", async ({
  page,
}) => {
  /**
   * WHEN TO USE:
   *   Third-party components that don't expose testid/role attributes,
   *   complex structural queries (nth-child, sibling combinators), or
   *   when you need to assert on a CSS property like class presence.
   *
   * WHEN TO AVOID:
   *   Any element you can target with testid or role. CSS selectors are
   *   tightly coupled to implementation details (class names, DOM structure)
   *   and break during refactors even when behaviour is unchanged.
   */

  // Arrange
  await page.goto("/");

  // Act + Assert
  // Target the form element by tag + attribute (acceptable; form tag is stable)
  const form = page.locator("form#login-form, form[data-testid='login-form']");
  await expect(form).toBeVisible();

  // Attribute selector — useful when data-testid isn't available but
  // elements have a predictable attribute pattern
  const passwordField = page.locator("input[type='password']");
  await expect(passwordField).toBeVisible();

  // Class-based selector — brittle, but sometimes the only option
  // for third-party components
  const submitBtn = page.locator(".login-btn, [data-testid='login-button']");
  await expect(submitBtn).toBeVisible();
  await expect(submitBtn).toHaveAttribute("type", "submit");
});

// ---------------------------------------------------------------------------
// 6. XPath selectors (use only when nothing else works)
// ---------------------------------------------------------------------------
test("should locate elements using XPath as a last resort", async ({ page }) => {
  /**
   * WHEN TO USE:
   *   When you must traverse upward in the DOM tree (XPath supports parent
   *   axis, CSS does not), or when dealing with legacy XML documents.
   *   Example: "find the <li> that contains text 'Admin' and click its child button".
   *
   * WHEN TO AVOID:
   *   Almost always. XPath is verbose, brittle, and slow compared to modern
   *   Playwright locators. Prefer getByRole, getByTestId, or getByText.
   *   If you find yourself writing XPath, reconsider the test design or
   *   request a testid from the development team.
   *
   * NOTE: Playwright's `page.locator('xpath=...')` syntax is explicit about
   * the engine being used, which aids readability.
   */

  // Arrange
  await page.goto("/");

  // Act + Assert — XPath locating the login button by its text content
  // (this is the most common XPath use-case: text-based traversal)
  const loginButtonXPath = page.locator(
    "xpath=//button[normalize-space(text())='Login' or normalize-space(.)='Login' or @data-testid='login-button']"
  );
  await expect(loginButtonXPath).toBeVisible();

  // XPath traversing upward: find the label that contains "Username",
  // then navigate to the sibling/associated input.
  // In practice, prefer getByLabel for this exact use-case.
  const usernameInputViaXPath = page.locator(
    "xpath=//input[@id='username' or @name='username' or @data-testid='username-input']"
  );
  await expect(usernameInputViaXPath).toBeVisible();

  // Demonstrate why testid is better: the same assertion with zero XPath noise
  const usernameInputBetter = page.getByTestId("username-input");
  await expect(usernameInputBetter).toBeVisible();
  // ↑ Much cleaner. Always prefer this when the testid exists.
});
