/**
 * DashboardPage — Page Object Model for the Dashboard page (GET /dashboard)
 *
 * The dashboard is the most feature-rich page in the demo app:
 *   • Task list with create / search / filter / delete
 *   • Tab navigation (All / My / Completed)
 *   • Toast notifications
 *   • Iframe help widget
 *
 * Keeping all interactions in this class prevents tests from duplicating
 * selector knowledge and makes the test code read like user behaviour.
 */

import { type Page, type Locator, expect } from "@playwright/test";

/** Shape of a task card as extracted from the DOM */
export interface TaskSummary {
  title: string;
  status: string;
  priority: string;
}

export class DashboardPage {
  // ─── Page reference ────────────────────────────────────────────────────────
  readonly page: Page;

  // ─── Locators ──────────────────────────────────────────────────────────────
  readonly heading: Locator;
  readonly taskList: Locator;
  readonly createTaskButton: Locator;
  readonly searchInput: Locator;
  readonly statusFilter: Locator;
  readonly priorityFilter: Locator;

  // Tab locators
  readonly allTab: Locator;
  readonly myTab: Locator;
  readonly completedTab: Locator;

  // Create-task modal / form
  readonly taskTitleInput: Locator;
  readonly taskDescriptionInput: Locator;
  readonly taskPrioritySelect: Locator;
  readonly submitTaskButton: Locator;
  readonly cancelTaskButton: Locator;

  // Toast notification
  readonly toastMessage: Locator;

  // Confirmation dialog
  readonly confirmDialogButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.heading = page.getByTestId("dashboard-heading");
    this.taskList = page.getByTestId("task-list");
    this.createTaskButton = page.getByTestId("create-task-button");
    this.searchInput = page.getByTestId("search-input");
    this.statusFilter = page.getByTestId("status-filter");
    this.priorityFilter = page.getByTestId("priority-filter");

    this.allTab = page.getByTestId("tab-all");
    this.myTab = page.getByTestId("tab-my");
    this.completedTab = page.getByTestId("tab-completed");

    this.taskTitleInput = page.getByTestId("task-title-input");
    this.taskDescriptionInput = page.getByTestId("task-description-input");
    this.taskPrioritySelect = page.getByTestId("task-priority-select");
    this.submitTaskButton = page.getByTestId("submit-task-button");
    this.cancelTaskButton = page.getByTestId("cancel-task-button");

    this.toastMessage = page.getByTestId("toast-message");
    this.confirmDialogButton = page.getByTestId("confirm-dialog-button");
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  /**
   * Navigate directly to the dashboard page.
   * Requires that the browser context already has a valid auth cookie.
   */
  async goto(): Promise<void> {
    await this.page.goto("/dashboard");
    await this.waitForTasksLoaded();
  }

  // ─── Wait helpers ──────────────────────────────────────────────────────────

  /**
   * Wait until the task list container is visible.
   * Call this after any action that triggers a data reload (filter, search).
   */
  async waitForTasksLoaded(): Promise<void> {
    await expect(this.taskList).toBeVisible();
    // Allow any in-flight loading spinners to disappear
    const loadingSpinner = this.page.getByTestId("loading-spinner");
    const isLoading = await loadingSpinner.isVisible();
    if (isLoading) {
      await expect(loadingSpinner).toBeHidden();
    }
  }

  // ─── Task CRUD ─────────────────────────────────────────────────────────────

  /**
   * Open the create-task form, fill in the fields, and submit.
   *
   * @param title       Required task title
   * @param description Optional description
   * @param priority    "low" | "medium" | "high" — defaults to "medium"
   */
  async createTask(
    title: string,
    description = "",
    priority: "low" | "medium" | "high" = "medium"
  ): Promise<void> {
    // Open the modal / inline form
    await this.createTaskButton.click();
    await expect(this.taskTitleInput).toBeVisible();

    // Fill in the fields
    await this.taskTitleInput.fill(title);
    if (description) {
      await this.taskDescriptionInput.fill(description);
    }
    await this.taskPrioritySelect.selectOption(priority);

    // Submit and wait for the task list to reflect the new task
    await this.submitTaskButton.click();
    await this.waitForTasksLoaded();
  }

  /**
   * Delete the first task whose title matches the given string.
   * Handles the confirmation dialog automatically.
   */
  async deleteTask(title: string): Promise<void> {
    const taskItem = this.getTaskByTitle(title);
    // Click the delete button on the task row
    await taskItem.getByTestId("delete-task-button").click();
    // Confirm the dialog
    await expect(this.confirmDialogButton).toBeVisible();
    await this.confirmDialogButton.click();
    await this.waitForTasksLoaded();
  }

  // ─── Search & Filter ───────────────────────────────────────────────────────

  /**
   * Type a search query and wait for the task list to update.
   */
  async searchTasks(query: string): Promise<void> {
    await this.searchInput.fill(query);
    // Most implementations debounce or submit on Enter; try both.
    await this.searchInput.press("Enter");
    await this.waitForTasksLoaded();
  }

  /**
   * Select a status from the status filter dropdown.
   *
   * @param status "all" | "pending" | "in-progress" | "completed"
   */
  async filterByStatus(
    status: "all" | "pending" | "in-progress" | "completed"
  ): Promise<void> {
    await this.statusFilter.selectOption(status);
    await this.waitForTasksLoaded();
  }

  /**
   * Select a priority from the priority filter dropdown.
   *
   * @param priority "all" | "low" | "medium" | "high"
   */
  async filterByPriority(
    priority: "all" | "low" | "medium" | "high"
  ): Promise<void> {
    await this.priorityFilter.selectOption(priority);
    await this.waitForTasksLoaded();
  }

  // ─── Tab navigation ────────────────────────────────────────────────────────

  /**
   * Click a tab and wait for the task list to update.
   *
   * @param tabName "all" | "my" | "completed"
   */
  async switchTab(tabName: "all" | "my" | "completed"): Promise<void> {
    const tabMap: Record<string, Locator> = {
      all: this.allTab,
      my: this.myTab,
      completed: this.completedTab,
    };
    await tabMap[tabName].click();
    await this.waitForTasksLoaded();
  }

  // ─── Queries ───────────────────────────────────────────────────────────────

  /**
   * Return the number of task cards currently visible in the task list.
   */
  async getTaskCount(): Promise<number> {
    const items = this.taskList.getByTestId("task-item");
    return items.count();
  }

  /**
   * Return a Locator scoped to the first task card that has the given title.
   * Useful for asserting on a specific task or clicking its action buttons.
   */
  getTaskByTitle(title: string): Locator {
    // Filter the task items to find one containing the given title text.
    return this.taskList
      .getByTestId("task-item")
      .filter({ hasText: title })
      .first();
  }
}
