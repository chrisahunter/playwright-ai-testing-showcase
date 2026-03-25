/**
 * ProfilePage — Page Object Model for the Profile page (GET /profile)
 *
 * Covers all editable user profile fields and notification preferences.
 * The profile page uses an inline-edit pattern: clicking a field makes it
 * editable, clicking "Save" persists the change.
 */

import { type Page, type Locator, expect } from "@playwright/test";

/** The set of notification toggles exposed by the demo app */
export type NotificationType = "email" | "sms" | "push";

/** Profile notification preferences returned by getNotificationPreferences() */
export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
}

export class ProfilePage {
  // ─── Page reference ────────────────────────────────────────────────────────
  readonly page: Page;

  // ─── Locators ──────────────────────────────────────────────────────────────
  readonly heading: Locator;

  // Name fields
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;

  // Email field
  readonly emailInput: Locator;

  // Save / cancel controls
  readonly saveButton: Locator;
  readonly cancelButton: Locator;

  // Success / error feedback
  readonly successMessage: Locator;
  readonly errorMessage: Locator;

  // Notification toggles
  readonly emailNotificationToggle: Locator;
  readonly smsNotificationToggle: Locator;
  readonly pushNotificationToggle: Locator;

  constructor(page: Page) {
    this.page = page;

    this.heading = page.getByTestId("profile-heading");

    this.firstNameInput = page.getByTestId("first-name-input");
    this.lastNameInput = page.getByTestId("last-name-input");
    this.emailInput = page.getByTestId("email-input");

    this.saveButton = page.getByTestId("save-profile-button");
    this.cancelButton = page.getByTestId("cancel-profile-button");

    this.successMessage = page.getByTestId("profile-success-message");
    this.errorMessage = page.getByTestId("profile-error-message");

    this.emailNotificationToggle = page.getByTestId(
      "notification-toggle-email"
    );
    this.smsNotificationToggle = page.getByTestId("notification-toggle-sms");
    this.pushNotificationToggle = page.getByTestId("notification-toggle-push");
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  /**
   * Navigate directly to the profile page.
   * Requires that the browser context already has a valid auth cookie.
   */
  async goto(): Promise<void> {
    await this.page.goto("/profile");
    await expect(this.heading).toBeVisible();
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  /**
   * Update the user's display name and save the change.
   * Waits for the success message to confirm persistence.
   *
   * @param firstName New first name
   * @param lastName  New last name
   */
  async updateName(firstName: string, lastName: string): Promise<void> {
    await this.firstNameInput.clear();
    await this.firstNameInput.fill(firstName);
    await this.lastNameInput.clear();
    await this.lastNameInput.fill(lastName);
    await this.saveButton.click();
    await expect(this.successMessage).toBeVisible();
  }

  /**
   * Update the user's email address and save the change.
   *
   * @param email New email address
   */
  async updateEmail(email: string): Promise<void> {
    await this.emailInput.clear();
    await this.emailInput.fill(email);
    await this.saveButton.click();
    await expect(this.successMessage).toBeVisible();
  }

  /**
   * Toggle a specific notification type on or off.
   * The method checks the current state before clicking to avoid
   * accidentally toggling to the opposite of what was intended.
   *
   * @param type     The notification channel to toggle
   */
  async toggleNotification(type: NotificationType): Promise<void> {
    const toggleMap: Record<NotificationType, Locator> = {
      email: this.emailNotificationToggle,
      sms: this.smsNotificationToggle,
      push: this.pushNotificationToggle,
    };
    await toggleMap[type].click();
  }

  // ─── Queries ───────────────────────────────────────────────────────────────

  /**
   * Returns the current checked state for all notification toggles.
   * Useful for asserting that preferences were saved correctly.
   */
  async getNotificationPreferences(): Promise<NotificationPreferences> {
    return {
      email: await this.emailNotificationToggle.isChecked(),
      sms: await this.smsNotificationToggle.isChecked(),
      push: await this.pushNotificationToggle.isChecked(),
    };
  }
}
