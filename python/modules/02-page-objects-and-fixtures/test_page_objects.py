"""
Module 02: Page Objects and Fixtures — Python

Demonstrates the Page Object Model pattern using Python classes and pytest fixtures.

Key concepts:
- Importing and using Page Objects defined in python/pages/
- Using conftest.py fixtures for authenticated pages
- Keeping test code clean by delegating UI interactions to page objects
- Testing CRUD operations through the UI using page objects

Run:
    pytest python/modules/02-page-objects-and-fixtures/ --base-url=http://localhost:3000 -v
"""

import pytest
from playwright.sync_api import Page, expect

# Import our page object classes
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../..'))

from python.pages.login_page import LoginPage
from python.pages.dashboard_page import DashboardPage


class TestLoginPageObject:
    """Tests using the LoginPage page object."""

    def test_login_with_page_object(self, page: Page, base_url: str) -> None:
        """
        Test 1: Login using the LoginPage page object.

        Compare this to Module 1's equivalent test — the test body is
        much cleaner because all locator and action details are in LoginPage.
        """
        login_page = LoginPage(page)
        login_page.goto()
        login_page.login("user", "user123")

        page.wait_for_url("**/dashboard")
        expect(page).to_have_url(lambda url: "dashboard" in url)

    def test_empty_submit_shows_error(self, page: Page, base_url: str) -> None:
        """
        Test 2: Submitting empty form shows an error — using page object methods.

        The page object's submit_empty() and is_error_visible() methods
        encapsulate the "what" without exposing the "how".
        """
        login_page = LoginPage(page)
        login_page.goto()
        login_page.submit_empty()

        # Using the page object's utility method
        assert login_page.is_error_visible(), "Error message should appear after empty submit"

    def test_admin_login(self, page: Page, base_url: str) -> None:
        """
        Test 3: Admin login uses convenience method on the page object.

        LoginPage provides role-specific convenience methods so test code
        reads like plain English.
        """
        login_page = LoginPage(page)
        login_page.login_as_admin()

        # Admin should be redirected to dashboard just like regular users
        expect(page).to_have_url(lambda url: "dashboard" in url)


class TestDashboardPageObject:
    """Tests using the DashboardPage page object with the authenticated_page fixture."""

    def test_dashboard_displays_task_list(self, authenticated_page: Page) -> None:
        """
        Test 4: Dashboard task list is visible using the authenticated_page fixture.

        The authenticated_page fixture (from conftest.py) provides a page
        already logged in, so tests don't need to repeat login steps.
        """
        dashboard = DashboardPage(authenticated_page)

        expect(dashboard.task_list).to_be_visible()
        expect(dashboard.create_task_button).to_be_visible()
        expect(dashboard.search_input).to_be_visible()

    def test_create_task_using_page_object(self, authenticated_page: Page) -> None:
        """
        Test 5: Create a task using the DashboardPage.create_task() method.

        The page object's create_task() method handles dialog interaction,
        keeping the test focused on the outcome rather than the steps.
        """
        dashboard = DashboardPage(authenticated_page)
        task_title = "Write unit tests for payment module"

        initial_count = dashboard.get_task_count()
        dashboard.create_task(task_title, "Cover edge cases for card validation")

        # Verify the task was created
        expect(dashboard.task_cards.filter(has_text=task_title)).to_be_visible()
        assert dashboard.get_task_count() > initial_count

    def test_search_and_filter_using_page_object(self, authenticated_page: Page) -> None:
        """
        Test 6: Search and filter operations using page object methods.

        Demonstrates chaining page object methods to perform multi-step
        workflows in a readable way.
        """
        dashboard = DashboardPage(authenticated_page)

        # Search for tasks
        dashboard.search_tasks("nonexistent_task_xyz_789")

        # After searching for a nonexistent task, either empty state appears
        # or zero task cards are shown
        # (Allow for debounce by waiting briefly)
        authenticated_page.wait_for_timeout(500)

        task_count = dashboard.get_task_count()
        empty_visible = dashboard.empty_state.is_visible()
        assert task_count == 0 or empty_visible, (
            "Searching for a nonexistent task should show 0 results or empty state"
        )

        # Clear search by searching for empty string
        dashboard.search_tasks("")
        authenticated_page.wait_for_timeout(500)

        # All tasks should be visible again
        # (This assumes the test database has at least one task)
        expect(dashboard.task_list).to_be_visible()
