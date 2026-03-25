"""
Dashboard Page Object — Python Implementation

Page Object Model for the main dashboard page (/dashboard).
Covers task CRUD operations, filtering, search, tabs, and navigation.

Usage:
    from python.pages.dashboard_page import DashboardPage

    def test_create_task(authenticated_page: Page) -> None:
        dashboard = DashboardPage(authenticated_page)
        dashboard.create_task("New task", "Task description")
        assert dashboard.task_list.is_visible()
"""

from playwright.sync_api import Page, Locator


class DashboardPage:
    """
    Page Object for the dashboard page (/dashboard).

    Assumes the user is already authenticated before this page object is used.
    Use the authenticated_page, admin_page, or readonly_page fixtures from
    conftest.py to get an authenticated Page instance.
    """

    def __init__(self, page: Page) -> None:
        self.page = page

        # Navigation
        self.navbar: Locator = page.get_by_test_id("navbar")
        self.nav_dashboard: Locator = page.get_by_test_id("nav-dashboard")
        self.nav_profile: Locator = page.get_by_test_id("nav-profile")
        self.nav_settings: Locator = page.get_by_test_id("nav-settings")
        self.nav_admin: Locator = page.get_by_test_id("nav-admin")

        # Task list and controls
        self.task_list: Locator = page.get_by_test_id("task-list")
        self.task_cards: Locator = page.get_by_test_id("task-card")
        self.create_task_button: Locator = page.get_by_test_id("create-task-button")
        self.search_input: Locator = page.get_by_test_id("search-input")
        self.status_filter: Locator = page.get_by_test_id("status-filter")
        self.empty_state: Locator = page.get_by_test_id("empty-state")

        # Task creation dialog
        self.create_task_dialog: Locator = page.get_by_test_id("create-task-dialog")
        self.task_title_input: Locator = page.get_by_test_id("task-title-input")
        self.task_description_input: Locator = page.get_by_test_id("task-description-input")
        self.task_due_date_input: Locator = page.get_by_test_id("task-due-date-input")
        self.save_task_button: Locator = page.get_by_test_id("save-task-button")
        self.cancel_task_button: Locator = page.get_by_test_id("cancel-task-button")

        # Notifications
        self.toast_notification: Locator = page.get_by_test_id("toast-notification")

        # Tab navigation (All / Active / Completed / Pending)
        self.tab_all: Locator = page.get_by_test_id("tab-all")
        self.tab_active: Locator = page.get_by_test_id("tab-active")
        self.tab_completed: Locator = page.get_by_test_id("tab-completed")
        self.tab_pending: Locator = page.get_by_test_id("tab-pending")

    # -----------------------------------------------------------------------
    # Navigation methods
    # -----------------------------------------------------------------------

    def goto(self) -> None:
        """Navigate to the dashboard and wait for it to fully load."""
        self.page.goto("/dashboard")
        self.task_list.wait_for(state="visible")

    # -----------------------------------------------------------------------
    # Task CRUD methods
    # -----------------------------------------------------------------------

    def create_task(self, title: str, description: str = "", due_date: str = "") -> None:
        """
        Open the create task dialog, fill in the fields, and submit.

        Args:
            title: Task title (required)
            description: Optional task description
            due_date: Optional due date in YYYY-MM-DD format
        """
        self.create_task_button.click()
        self.create_task_dialog.wait_for(state="visible")
        self.task_title_input.fill(title)
        if description:
            self.task_description_input.fill(description)
        if due_date:
            self.task_due_date_input.fill(due_date)
        self.save_task_button.click()

    def delete_task(self, task_title: str, confirm: bool = True) -> None:
        """
        Delete a task by its title text.

        Finds the task card containing the given title, clicks delete,
        and optionally confirms the deletion dialog.

        Args:
            task_title: The text of the task title to find and delete
            confirm: If True (default), confirms the deletion dialog
        """
        task_card = self.task_cards.filter(has_text=task_title).first()
        task_card.get_by_test_id("delete-task-button").click()

        confirm_dialog = self.page.get_by_test_id("confirm-dialog")
        confirm_dialog.wait_for(state="visible")

        if confirm:
            self.page.get_by_test_id("confirm-delete-button").click()
            confirm_dialog.wait_for(state="hidden")
        else:
            self.page.get_by_test_id("cancel-delete-button").click()
            confirm_dialog.wait_for(state="hidden")

    def edit_task(self, task_title: str, new_title: str = "", new_description: str = "") -> None:
        """
        Edit a task by its current title.

        Opens the task's edit dialog and updates the specified fields.
        Fields left empty/default are not modified.

        Args:
            task_title: The current title to find the task
            new_title: New title to set (leave empty to keep current)
            new_description: New description to set (leave empty to keep current)
        """
        task_card = self.task_cards.filter(has_text=task_title).first()
        task_card.get_by_test_id("edit-task-button").click()

        edit_dialog = self.page.get_by_test_id("edit-task-dialog")
        edit_dialog.wait_for(state="visible")

        if new_title:
            title_input = self.page.get_by_test_id("task-title-input")
            title_input.clear()
            title_input.fill(new_title)

        if new_description:
            desc_input = self.page.get_by_test_id("task-description-input")
            desc_input.clear()
            desc_input.fill(new_description)

        self.page.get_by_test_id("save-task-button").click()

    # -----------------------------------------------------------------------
    # Filter and search methods
    # -----------------------------------------------------------------------

    def filter_by_status(self, status: str) -> None:
        """
        Filter the task list by status.

        Args:
            status: One of 'all', 'pending', 'active', 'completed'
        """
        self.status_filter.select_option(status)

    def search_tasks(self, query: str) -> None:
        """
        Search tasks by typing in the search input and pressing Enter.

        Args:
            query: The search string to type
        """
        self.search_input.fill(query)
        self.search_input.press("Enter")

    def switch_tab(self, tab: str) -> None:
        """
        Switch to a task category tab.

        Args:
            tab: One of 'all', 'active', 'completed', 'pending'
        """
        tab_locators = {
            "all": self.tab_all,
            "active": self.tab_active,
            "completed": self.tab_completed,
            "pending": self.tab_pending,
        }
        if tab not in tab_locators:
            raise ValueError(f"Unknown tab: {tab}. Must be one of: {list(tab_locators.keys())}")
        tab_locators[tab].click()

    # -----------------------------------------------------------------------
    # Utility methods
    # -----------------------------------------------------------------------

    def get_task_count(self) -> int:
        """Return the number of task cards currently visible in the list."""
        return self.task_cards.count()

    def is_task_visible(self, task_title: str) -> bool:
        """Return True if a task with the given title is visible in the list."""
        return self.task_cards.filter(has_text=task_title).is_visible()

    def wait_for_toast(self, contains_text: str = "", timeout: int = 5000) -> None:
        """
        Wait for a toast notification to appear.

        Args:
            contains_text: Optional text the toast should contain
            timeout: Max milliseconds to wait (default 5000)
        """
        self.toast_notification.wait_for(state="visible", timeout=timeout)
        if contains_text:
            self.page.wait_for_function(
                f"document.querySelector('[data-testid=\"toast-notification\"]')"
                f"?.textContent?.includes('{contains_text}')"
            )
