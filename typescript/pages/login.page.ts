/**
 * LoginPage — Page Object Model for the Login page (GET /)
 *
 * Encapsulates all selectors and interactions for the login page.
 * Tests import this class instead of writing raw locator calls, which means:
 *   • Selector changes are fixed in one place, not scattered across test files
 *   • Tests read like business logic ("login as user"), not implementation
 *   • Reuse across multiple test files without duplication
 */

import { type Page, type Locator, expect } from "@playwright/test";

export class LoginPage {
  // ─── Page reference ────────────────────────────────────────────────────────
  readonly page: Page;

  // ─── Locators (lazily evaluated — no DOM access until used) ────────────────
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly rememberMeCheckbox: Locator;
  readonly loginButton: Locator;
  readonly errorMessage: Locator;
  readonly loginForm: Locator;

  constructor(page: Page) {
    this.page = page;

    // Always prefer data-testid. They are stable contracts between the test
    // suite and the development team; they survive CSS refactors and copy edits.
    this.usernameInput = page.getByTestId("username-input");
    this.passwordInput = page.getByTestId("password-input");
    this.rememberMeCheckbox = page.getByTestId("remember-me-checkbox");
    this.loginButton = page.getByTestId("login-button");
    this.errorMessage = page.getByTestId("error-message");
    this.loginForm = page.getByTestId("login-form");
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  /**
   * Navigate to the login page and wait until the form is visible.
   * Use this at the start of every test that needs a fresh login page.
   */
  async goto(): Promise<void> {
    await this.page.goto("/");
    // Wait for the form to be visible before returning — ensures the page is
    // interactive and avoids race conditions in the first test action.
    await expect(this.loginForm).toBeVisible();
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  /**
   * Fill in the credentials and click the login button.
   * Does NOT assert the outcome — use `loginAndExpectDashboard` for that.
   */
  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /**
   * Log in with valid credentials and assert that the browser lands on
   * the dashboard. Throws if the redirect does not happen within the timeout.
   *
   * Use this when you want to authenticate as a pre-condition for another
   * feature test (e.g., creating a task).
   */
  async loginAndExpectDashboard(
    username: string,
    password: string
  ): Promise<void> {
    await this.login(username, password);
    await expect(this.page).toHaveURL(/\/dashboard/);
    // Also assert a landmark element so we know the dashboard rendered, not
    // just that the URL changed.
    await expect(this.page.getByTestId("dashboard-heading")).toBeVisible();
  }

  // ─── Assertions / Queries ──────────────────────────────────────────────────

  /**
   * Returns the trimmed text content of the error banner, or null if the
   * banner is not currently visible.
   */
  async getErrorMessage(): Promise<string | null> {
    const isVisible = await this.errorMessage.isVisible();
    if (!isVisible) return null;
    return (await this.errorMessage.textContent())?.trim() ?? null;
  }

  /**
   * Returns true if the "Remember me" checkbox is currently checked.
   */
  async isRememberMeChecked(): Promise<boolean> {
    return this.rememberMeCheckbox.isChecked();
  }
}
