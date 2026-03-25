"""
Module 03: API Testing with Playwright's APIRequestContext — Python

Demonstrates using Playwright's APIRequestContext for direct HTTP API testing
alongside browser-based UI tests. Python's dict/JSON handling makes Playwright
API testing feel very natural compared to TypeScript.

Key concepts:
- Using APIRequestContext for HTTP requests (GET, POST, PUT, DELETE)
- Validating response status codes and JSON bodies
- Using the API for test setup/teardown (faster than UI-based setup)
- Combining API setup with UI verification (hybrid tests)

Run:
    pytest python/modules/03-api-testing/ --base-url=http://localhost:3000 -v
"""

import pytest
from playwright.sync_api import APIRequestContext, Page, expect


class TestApiTaskCRUD:
    """
    Tests for the task management API using Playwright's APIRequestContext.

    Note: These tests assume the API uses cookie-based authentication.
    If the API uses token-based auth, adjust the headers accordingly.
    """

    def test_get_tasks_returns_list(self, authenticated_api_context: APIRequestContext) -> None:
        """
        Test 1: GET /api/tasks returns a list of tasks.

        Validates the response structure and status code.
        """
        response = authenticated_api_context.get("/api/tasks")

        assert response.status == 200, f"Expected 200, got {response.status}: {response.text()}"

        body = response.json()
        # The response should be a list (array)
        assert isinstance(body, list), f"Expected a list, got {type(body)}: {body}"

    def test_create_task_returns_201(self, authenticated_api_context: APIRequestContext) -> None:
        """
        Test 2: POST /api/tasks creates a task and returns 201 with the task data.

        Tests the complete request-response cycle for task creation.
        """
        task_data = {
            "title": "API test task",
            "description": "Created by Playwright API test",
            "status": "pending",
        }

        response = authenticated_api_context.post("/api/tasks", data=task_data)

        assert response.status == 201, f"Expected 201, got {response.status}: {response.text()}"

        created_task = response.json()
        assert created_task.get("title") == task_data["title"]
        assert created_task.get("status") == task_data["status"]
        assert "id" in created_task, "Response must include an id field"

        # Cleanup: delete the task we just created
        task_id = created_task["id"]
        authenticated_api_context.delete(f"/api/tasks/{task_id}")

    def test_update_task_changes_status(self, authenticated_api_context: APIRequestContext) -> None:
        """
        Test 3: PUT /api/tasks/:id updates a task's status.

        Demonstrates create → update → verify cycle entirely via API.
        Using the API for this chain is ~10x faster than the equivalent UI test.
        """
        # Step 1: Create a task via API
        create_response = authenticated_api_context.post(
            "/api/tasks",
            data={"title": "Task to update", "status": "pending"},
        )
        assert create_response.status == 201
        task = create_response.json()
        task_id = task["id"]

        # Step 2: Update the task status
        update_response = authenticated_api_context.put(
            f"/api/tasks/{task_id}",
            data={"status": "completed"},
        )
        assert update_response.status == 200, (
            f"Update failed: {update_response.status} {update_response.text()}"
        )

        updated_task = update_response.json()
        assert updated_task.get("status") == "completed"

        # Cleanup
        authenticated_api_context.delete(f"/api/tasks/{task_id}")

    def test_delete_task_returns_204(self, authenticated_api_context: APIRequestContext) -> None:
        """
        Test 4: DELETE /api/tasks/:id removes the task and returns 204.

        Tests that:
        1. Deletion returns the correct status code
        2. A subsequent GET for the deleted task returns 404
        """
        # Create a task to delete
        create_response = authenticated_api_context.post(
            "/api/tasks",
            data={"title": "Task to delete"},
        )
        task_id = create_response.json()["id"]

        # Delete it
        delete_response = authenticated_api_context.delete(f"/api/tasks/{task_id}")
        assert delete_response.status == 204, (
            f"Expected 204 No Content, got {delete_response.status}"
        )

        # Verify it's actually gone
        get_response = authenticated_api_context.get(f"/api/tasks/{task_id}")
        assert get_response.status == 404, (
            f"Expected 404 after deletion, got {get_response.status}"
        )

    def test_create_task_validates_required_fields(
        self, authenticated_api_context: APIRequestContext
    ) -> None:
        """
        Test 5: POST /api/tasks returns 422 when required fields are missing.

        Validates the API's input validation — tasks without a title should
        be rejected at the API level, not just the UI level.
        """
        # Attempt to create a task with no title
        response = authenticated_api_context.post(
            "/api/tasks",
            data={"description": "A task without a title"},
        )

        # API should reject this with a 4xx status
        assert response.status in (400, 422), (
            f"Expected 400 or 422 for missing title, got {response.status}: {response.text()}"
        )

    def test_api_create_then_ui_verify(
        self, authenticated_api_context: APIRequestContext, authenticated_page: Page
    ) -> None:
        """
        Test 6: Create a task via API and verify it appears in the UI.

        This hybrid test pattern is valuable for:
        - Testing the full stack end-to-end (API → database → UI rendering)
        - Using fast API setup with the UI verification that matters

        API setup is used to create known, controlled state. UI is used to
        verify that the data is correctly rendered to the user.
        """
        task_title = "Hybrid test task — created via API"

        # Create the task via API (fast, no browser interaction needed)
        create_response = authenticated_api_context.post(
            "/api/tasks",
            data={"title": task_title, "status": "pending"},
        )
        assert create_response.status == 201
        task_id = create_response.json()["id"]

        # Navigate to the dashboard and verify the task is visible in the UI
        authenticated_page.goto("/dashboard")
        authenticated_page.get_by_test_id("task-list").wait_for(state="visible")

        task_in_ui = authenticated_page.get_by_test_id("task-card").filter(has_text=task_title)
        expect(task_in_ui).to_be_visible()

        # Cleanup via API
        authenticated_api_context.delete(f"/api/tasks/{task_id}")
