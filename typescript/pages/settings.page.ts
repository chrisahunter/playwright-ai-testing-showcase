/**
 * SettingsPage — Page Object Model for the Settings page (GET /settings)
 *
 * Covers:
 *   • Theme toggle (light / dark)
 *   • Language / locale selection
 *   • Any other preference dropdowns
 */

import { type Page, type Locator, expect } from "@playwright/test";

export type Theme = "light" | "dark";

export class SettingsPage {
  // ─── Page reference ────────────────────────────────────────────────────────
  readonly page: Page;

  // ─── Locators ──────────────────────────────────────────────────────────────
  readonly heading: Locator;
  readonly themeToggle: Locator;
  readonly languageSelect: Locator;
  readonly saveButton: Locator;
  readonly successMessage: Locator;

  constructor(page: Page) {
    this.page = page;

    this.heading = page.getByTestId("settings-heading");
    this.themeToggle = page.getByTestId("theme-toggle");
    this.languageSelect = page.getByTestId("language-select");
    this.saveButton = page.getByTestId("save-settings-button");
    this.successMessage = page.getByTestId("settings-success-message");
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  /**
   * Navigate directly to the settings page.
   * Requires that the browser context already has a valid auth cookie.
   */
  async goto(): Promise<void> {
    await this.page.goto("/settings");
    await expect(this.heading).toBeVisible();
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  /**
   * Click the theme toggle button.
   * The UI switches between light and dark mode.
   * After toggling, the new theme is reflected on the `<html>` or `<body>`
   * element as a class or data attribute (app-dependent).
   */
  async toggleTheme(): Promise<void> {
    await this.themeToggle.click();
  }

  /**
   * Select a language from the language dropdown.
   *
   * @param lang The option value to select (e.g., "en", "es", "fr")
   */
  async selectLanguage(lang: string): Promise<void> {
    await this.languageSelect.selectOption(lang);
    // Some apps auto-save on selection; others require an explicit save.
    // We attempt to save if the save button is visible.
    const isSaveVisible = await this.saveButton.isVisible();
    if (isSaveVisible) {
      await this.saveButton.click();
      await expect(this.successMessage).toBeVisible();
    }
  }

  // ─── Queries ───────────────────────────────────────────────────────────────

  /**
   * Returns the current theme by inspecting the DOM.
   *
   * Convention: the demo app adds a `data-theme` attribute to `<html>`.
   * Falls back to class detection if the attribute is not present.
   */
  async getCurrentTheme(): Promise<Theme> {
    const htmlTheme = await this.page.evaluate((): string => {
      const html = document.documentElement;
      // Try data-theme attribute first
      const dataTheme = html.getAttribute("data-theme");
      if (dataTheme) return dataTheme;
      // Fall back to class inspection
      if (html.classList.contains("dark")) return "dark";
      return "light";
    });

    return htmlTheme === "dark" ? "dark" : "light";
  }
}
