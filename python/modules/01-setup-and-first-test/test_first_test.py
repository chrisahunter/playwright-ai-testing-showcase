"""
Module 01: Setup and First Tests — Python

Demonstrates the fundamentals of Playwright with pytest-playwright in Python:
- Page navigation and URL assertions
- Locating elements with data-testid attributes
- Filling forms and clicking buttons
- Waiting for elements and URL changes
- Basic assertions with expect()

Install:
    pip install pytest-playwright
    playwright install chromium

Run:
    pytest python/modules/01-setup-and-first-test/ --base-url=http://localhost:3000 -v
"""

import re
import pytest
from playwright.sync_api import Page, expect


class TestFirstTests:
    """
    Introductory tests covering core Playwright patterns in Python.

    These tests use the pytest-playwright sync API. If you prefer async,
    replace 'from playwright.sync_api import Page' with the async version
    and add 'async def' + 'await' keywords appropriately.
    """

    def test_login_page_loads(self, page: Page, base_url: str) -> None:
        """
        Test 1: Verify the login page loads and displays key elements.

        This is the simplest possible Playwright test — navigate to a URL
        and verify the expected elements are present.
        """
        page.goto(base_url)

        # expect() is Playwright's web-first assertion helper.
        # It automatically retries until the condition is met or times out.
        expect(page.get_by_test_id("login-form")).to_be_visible()
        expect(page.get_by_test_id("username-input")).to_be_visible()
        expect(page.get_by_test_id("password-input")).to_be_visible()
        expect(page.get_by_test_id("login-button")).to_be_visible()

        # Verify the page title
        expect(page).to_have_title(re.compile(r".*login.*|.*sign in.*", re.IGNORECASE))

    def test_successful_login_redirects_to_dashboard(self, page: Page, base_url: str) -> None:
        """
        Test 2: Successful login redirects to the dashboard.

        Demonstrates form filling, button clicking, and URL-based assertions.
        """
        page.goto(base_url)

        page.get_by_test_id("username-input").fill("user")
        page.get_by_test_id("password-input").fill("user123")
        page.get_by_test_id("login-button").click()

        # wait_for_url waits until the URL matches the pattern
        page.wait_for_url("**/dashboard")

        # Verify we're actually on the dashboard
        expect(page).to_have_url(re.compile(r".*/dashboard"))
        expect(page.get_by_test_id("task-list")).to_be_visible()

    def test_invalid_credentials_show_error(self, page: Page, base_url: str) -> None:
        """
        Test 3: Invalid credentials display an error message.

        Demonstrates asserting that an element appears after an action.
        """
        page.goto(base_url)

        page.get_by_test_id("username-input").fill("wronguser")
        page.get_by_test_id("password-input").fill("wrongpassword")
        page.get_by_test_id("login-button").click()

        # Error message should appear
        error = page.get_by_test_id("error-message")
        expect(error).to_be_visible()
        # Verify the URL didn't change to dashboard
        expect(page).not_to_have_url(re.compile(r".*/dashboard"))

    def test_page_title_and_heading(self, page: Page, base_url: str) -> None:
        """
        Test 4: Page has correct title and heading text.

        Demonstrates text-based assertions on elements.
        """
        page.goto(base_url)

        # Wait for the page to load
        expect(page.get_by_test_id("login-form")).to_be_visible()

        # Check the page heading
        heading = page.get_by_role("heading", level=1)
        expect(heading).to_be_visible()

    def test_keyboard_navigation_submits_form(self, page: Page, base_url: str) -> None:
        """
        Test 5: Tab between fields and submit with Enter key.

        Demonstrates keyboard interaction — important for accessibility testing.
        """
        page.goto(base_url)

        # Click username input then use Tab to move to password
        page.get_by_test_id("username-input").click()
        page.get_by_test_id("username-input").fill("user")
        page.keyboard.press("Tab")

        # Verify focus moved to password input
        password_input = page.get_by_test_id("password-input")
        expect(password_input).to_be_focused()
        password_input.fill("user123")

        # Submit with Enter key instead of clicking the button
        password_input.press("Enter")
        page.wait_for_url("**/dashboard")
        expect(page.get_by_test_id("task-list")).to_be_visible()

    def test_page_screenshot_captures_state(self, page: Page, base_url: str) -> None:
        """
        Test 6: Screenshot capture for debugging and documentation.

        Demonstrates how to capture screenshots during tests.
        Screenshots are saved to test-results/ and included in the HTML report.
        """
        page.goto(base_url)
        expect(page.get_by_test_id("login-form")).to_be_visible()

        # Take a screenshot — useful for CI debugging and documentation
        # Path is relative to the pytest working directory
        page.screenshot(path="test-results/login-page-screenshot.png")

        # Continue testing — screenshot doesn't interrupt the test flow
        page.get_by_test_id("username-input").fill("user")
        page.get_by_test_id("password-input").fill("user123")
        page.get_by_test_id("login-button").click()
        page.wait_for_url("**/dashboard")

        # Screenshot after login
        page.screenshot(path="test-results/dashboard-screenshot.png")

        expect(page.get_by_test_id("task-list")).to_be_visible()
