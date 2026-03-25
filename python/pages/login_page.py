"""
Login Page Object — Python Implementation

Page Object Model for the login page (/).
Mirrors the TypeScript LoginPage class to demonstrate language parity.

Usage:
    from python.pages.login_page import LoginPage

    def test_login(page: Page) -> None:
        login = LoginPage(page)
        login.goto()
        login.login("user", "user123")
        page.wait_for_url("**/dashboard")
"""

from playwright.sync_api import Page, Locator


class LoginPage:
    """
    Page Object for the application login page.

    Encapsulates all locators and actions for authentication flows.
    Does not contain assertions — those belong in test files.
    """

    def __init__(self, page: Page) -> None:
        self.page = page

        # Interactive elements
        self.username_input: Locator = page.get_by_test_id("username-input")
        self.password_input: Locator = page.get_by_test_id("password-input")
        self.login_button: Locator = page.get_by_test_id("login-button")
        self.forgot_password_link: Locator = page.get_by_test_id("forgot-password-link")

        # Display elements (used for assertions in tests)
        self.error_message: Locator = page.get_by_test_id("error-message")
        self.username_error: Locator = page.get_by_test_id("username-error")
        self.login_form: Locator = page.get_by_test_id("login-form")

    def goto(self) -> None:
        """Navigate to the login page and wait for the form to be visible."""
        self.page.goto("/")
        self.login_form.wait_for(state="visible")

    def login(self, username: str, password: str) -> None:
        """
        Fill in credentials and submit the login form.

        Does not assert the result — the caller should verify the outcome
        (successful redirect or error message).

        Args:
            username: The username to authenticate with
            password: The password to authenticate with
        """
        self.username_input.fill(username)
        self.password_input.fill(password)
        self.login_button.click()

    def login_as_user(self) -> None:
        """
        Convenience method to log in as the standard user.
        Navigates to / first, then submits credentials.
        """
        self.goto()
        self.login("user", "user123")
        self.page.wait_for_url("**/dashboard")

    def login_as_admin(self) -> None:
        """
        Convenience method to log in as the admin user.
        Navigates to / first, then submits credentials.
        """
        self.goto()
        self.login("admin", "admin123")
        self.page.wait_for_url("**/dashboard")

    def login_as_readonly(self) -> None:
        """
        Convenience method to log in as the read-only user.
        Navigates to / first, then submits credentials.
        """
        self.goto()
        self.login("readonly", "readonly123")
        self.page.wait_for_url("**/dashboard")

    def submit_empty(self) -> None:
        """
        Click the login button without filling in any fields.
        Used to test required field validation.
        """
        self.login_button.click()

    def is_error_visible(self) -> bool:
        """Return True if the login error message is currently visible."""
        return self.error_message.is_visible()

    def get_error_text(self) -> str:
        """Return the text content of the error message element."""
        return self.error_message.text_content() or ""
