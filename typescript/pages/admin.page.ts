/**
 * AdminPage — Page Object Model for the Admin panel (GET /admin)
 *
 * The admin panel is restricted to users with the "admin" role.
 * Tests that exercise admin-only functionality should use the
 * `adminAuthenticatedPage` fixture (defined in fixtures/test-fixtures.ts).
 *
 * Non-admin users who navigate to /admin should see a 403 / Forbidden screen.
 */

import { type Page, type Locator, expect } from "@playwright/test";

/** Shape of a row returned by getUserList() */
export interface AdminUserRow {
  username: string;
  role: string;
  email?: string;
}

export class AdminPage {
  // ─── Page reference ────────────────────────────────────────────────────────
  readonly page: Page;

  // ─── Locators ──────────────────────────────────────────────────────────────
  readonly heading: Locator;
  readonly userTable: Locator;
  readonly userTableRows: Locator;

  // Forbidden / access-denied state (shown for non-admin users)
  readonly forbiddenMessage: Locator;
  readonly accessDeniedHeading: Locator;

  // Stats / overview cards (admin dashboard widgets)
  readonly totalUsersCard: Locator;
  readonly totalTasksCard: Locator;

  constructor(page: Page) {
    this.page = page;

    this.heading = page.getByTestId("admin-heading");
    this.userTable = page.getByTestId("user-table");
    this.userTableRows = page.getByTestId("user-table-row");

    this.forbiddenMessage = page.getByTestId("forbidden-message");
    this.accessDeniedHeading = page.getByRole("heading", {
      name: /forbidden|access denied|403/i,
    });

    this.totalUsersCard = page.getByTestId("stat-total-users");
    this.totalTasksCard = page.getByTestId("stat-total-tasks");
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  /**
   * Navigate directly to the admin panel.
   * The resulting page state depends on the current user's role:
   *   • admin  → admin panel is rendered
   *   • others → forbidden / redirect screen
   */
  async goto(): Promise<void> {
    await this.page.goto("/admin");
    // Wait for either the admin heading or the forbidden message to appear
    await Promise.race([
      expect(this.heading).toBeVisible(),
      expect(this.forbiddenMessage).toBeVisible(),
    ]).catch(() => {
      // If neither appears, the test will fail on the next assertion anyway.
    });
  }

  // ─── Queries ───────────────────────────────────────────────────────────────

  /**
   * Returns true if the admin panel content is rendered (i.e., the current
   * user has the admin role and was granted access).
   */
  async isAdminPanelVisible(): Promise<boolean> {
    return this.heading.isVisible();
  }

  /**
   * Extracts and returns all user rows from the admin user table.
   * Throws if the table is not visible (e.g., non-admin user).
   */
  async getUserList(): Promise<AdminUserRow[]> {
    await expect(this.userTable).toBeVisible();

    const rows = await this.userTableRows.all();
    const users: AdminUserRow[] = [];

    for (const row of rows) {
      const username =
        (await row.getByTestId("user-username").textContent())?.trim() ?? "";
      const role =
        (await row.getByTestId("user-role").textContent())?.trim() ?? "";
      const emailEl = row.getByTestId("user-email");
      const email = (await emailEl.isVisible())
        ? (await emailEl.textContent())?.trim()
        : undefined;

      users.push({ username, role, email });
    }

    return users;
  }

  /**
   * Find and return a single user row by username.
   * Returns undefined if the user is not found in the table.
   */
  async getUserByUsername(
    username: string
  ): Promise<AdminUserRow | undefined> {
    const allUsers = await this.getUserList();
    return allUsers.find((u) => u.username === username);
  }
}
