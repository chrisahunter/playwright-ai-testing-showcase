"""
Root conftest.py — Shared pytest-playwright fixtures

This file defines fixtures shared across all Python test modules. pytest
automatically discovers and applies conftest.py files in parent directories,
so every test file in python/modules/ has access to these fixtures.

Fixtures defined here:
- base_url: The base URL of the application under test
- authenticated_page: A Page already logged in as the standard 'user'
- admin_page: A Page already logged in as 'admin'
- readonly_page: A Page logged in as 'readonly' (read-only access)
- api_context: An APIRequestContext for direct API calls

Install: pip install pytest-playwright
Run:     pytest python/ --base-url=http://localhost:3000
"""

import pytest
from playwright.sync_api import Page, APIRequestContext, Playwright


# ---------------------------------------------------------------------------
# Configuration fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def base_url() -> str:
    """
    The base URL for the application under test.

    Override at the command line: pytest --base-url=https://staging.example.com
    or in pytest.ini / pyproject.toml:

        [tool.pytest.ini_options]
        base_url = "http://localhost:3000"

    pytest-playwright injects this automatically via the --base-url CLI option.
    This fixture is here for explicit use in tests that need it as a string.
    """
    return "http://localhost:3000"


# ---------------------------------------------------------------------------
# Authentication fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def authenticated_page(page: Page, base_url: str) -> Page:
    """
    A Playwright Page fixture already authenticated as the standard 'user'.

    The 'user' role has read/write access to tasks but no admin privileges.
    Use this fixture for tests that require a logged-in session.

    Usage:
        def test_can_view_dashboard(authenticated_page: Page) -> None:
            authenticated_page.goto("/dashboard")
            assert authenticated_page.get_by_test_id("task-list").is_visible()
    """
    page.goto(base_url)
    page.get_by_test_id("username-input").fill("user")
    page.get_by_test_id("password-input").fill("user123")
    page.get_by_test_id("login-button").click()
    page.wait_for_url("**/dashboard")
    # Ensure the dashboard has fully rendered before yielding
    page.get_by_test_id("task-list").wait_for(state="visible")
    return page


@pytest.fixture
def admin_page(page: Page, base_url: str) -> Page:
    """
    A Playwright Page fixture already authenticated as 'admin'.

    The 'admin' role has full access including user management (/admin),
    system settings, and the ability to manage all users' tasks.

    Usage:
        def test_admin_can_access_admin_panel(admin_page: Page) -> None:
            admin_page.goto("/admin")
            assert admin_page.get_by_test_id("user-management-table").is_visible()
    """
    page.goto(base_url)
    page.get_by_test_id("username-input").fill("admin")
    page.get_by_test_id("password-input").fill("admin123")
    page.get_by_test_id("login-button").click()
    page.wait_for_url("**/dashboard")
    page.get_by_test_id("task-list").wait_for(state="visible")
    return page


@pytest.fixture
def readonly_page(page: Page, base_url: str) -> Page:
    """
    A Playwright Page fixture already authenticated as 'readonly'.

    The 'readonly' role can view tasks but cannot create, edit, or delete them.
    Use this fixture to verify that write operations are correctly restricted.

    Usage:
        def test_readonly_cannot_create_tasks(readonly_page: Page) -> None:
            assert not readonly_page.get_by_test_id("create-task-button").is_visible()
    """
    page.goto(base_url)
    page.get_by_test_id("username-input").fill("readonly")
    page.get_by_test_id("password-input").fill("readonly123")
    page.get_by_test_id("login-button").click()
    page.wait_for_url("**/dashboard")
    page.get_by_test_id("task-list").wait_for(state="visible")
    return page


# ---------------------------------------------------------------------------
# API fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def api_context(playwright: Playwright, base_url: str) -> APIRequestContext:
    """
    An APIRequestContext for direct API calls without a browser.

    This fixture is used for test setup (creating test data) and teardown
    (cleaning up after tests). Using the API for setup is faster than
    using the UI and produces more reliable test isolation.

    The context is scoped to the test function — a fresh context per test
    prevents authentication state from leaking between tests.

    Usage:
        def test_api_creates_task(api_context: APIRequestContext) -> None:
            response = api_context.post("/api/tasks", data={"title": "Test task"})
            assert response.status == 201

    Note: For authenticated API calls, include credentials in the request.
    The API may use cookie-based or token-based auth — adjust headers as needed.
    """
    context = playwright.request.new_context(base_url=base_url)
    yield context
    # Dispose the context after each test to release resources
    context.dispose()


@pytest.fixture
def authenticated_api_context(playwright: Playwright, base_url: str) -> APIRequestContext:
    """
    An APIRequestContext pre-authenticated as the 'user' role.

    Uses the /api/auth/login endpoint to obtain a session cookie, then
    includes that cookie in all subsequent API requests.

    This is useful for tests that need to make authenticated API calls
    outside of a browser context (e.g., setup, teardown, data seeding).
    """
    context = playwright.request.new_context(base_url=base_url)

    # Authenticate and store the session cookie
    response = context.post(
        "/api/auth/login",
        data={"username": "user", "password": "user123"},
    )
    assert response.status == 200, (
        f"Authentication failed during test setup: {response.status} {response.text()}"
    )

    # The context automatically stores and sends the session cookie
    yield context
    context.dispose()


# ---------------------------------------------------------------------------
# Test data fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def sample_task_data() -> dict:
    """
    A dictionary of valid task data for use in creation tests.

    Returns data that will pass all validation rules.
    """
    return {
        "title": "Automate regression suite",
        "description": "Convert manual test cases TC-100 through TC-150 to Playwright",
        "status": "pending",
    }


@pytest.fixture
def created_task(authenticated_api_context: APIRequestContext, sample_task_data: dict) -> dict:
    """
    Creates a task via the API and yields the task data (including its server-assigned ID).
    Deletes the task after the test completes.

    Use this fixture when a test needs an existing task to interact with:
        def test_can_edit_task(authenticated_page: Page, created_task: dict) -> None:
            task_id = created_task["id"]
            ...
    """
    # Create the task
    response = authenticated_api_context.post("/api/tasks", data=sample_task_data)
    assert response.status == 201, f"Failed to create test task: {response.text()}"
    task = response.json()

    yield task

    # Teardown: delete the task after the test
    authenticated_api_context.delete(f"/api/tasks/{task['id']}")
