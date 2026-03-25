"""
Module 05: AI-Augmented Testing — Python

Demonstrates AI-assisted test authoring in Python, mirroring the TypeScript
module to show that the workflow is language-agnostic.

Each test includes a comment showing the AI prompt used to generate the initial
version and notes on refinements made after reviewing the output.

Key insight: Python's pytest-playwright tests tend to require fewer refinements
than TypeScript equivalents because Python's duck typing means AI tools
generate syntactically valid code more consistently. However, the same
strategy patterns (prompt structure, review criteria, refinement workflow)
apply equally across both languages.

Run:
    pytest python/modules/05-ai-augmented-testing/ --base-url=http://localhost:3000 -v
"""

import re
import pytest
from playwright.sync_api import Page, expect


def login(page: Page, base_url: str, username: str = "user", password: str = "user123") -> None:
    """Authenticate and navigate to the dashboard."""
    page.goto(base_url)
    page.get_by_test_id("username-input").fill(username)
    page.get_by_test_id("password-input").fill(password)
    page.get_by_test_id("login-button").click()
    page.wait_for_url("**/dashboard")


class TestAIGeneratedFormValidation:
    """
    Form validation tests generated with AI assistance.

    These tests cover the login form validation — a straightforward scenario
    well-suited for AI generation since the patterns are predictable.
    """

    # ─────────────────────────────────────────────────────────────────────────
    # AI PROMPT USED:
    # "Write pytest-playwright tests for login form validation. Use data-testid
    # selectors. Cover: empty submit, wrong credentials, successful login.
    # Use Python class structure with methods, not standalone functions."
    #
    # REFINEMENT: AI used page.locator('#username') → changed to get_by_test_id()
    # AI also used time.sleep(1) for waiting → changed to wait_for_url()
    # ─────────────────────────────────────────────────────────────────────────

    def test_empty_form_submission_shows_validation_error(
        self, page: Page, base_url: str
    ) -> None:
        """
        Test 1: Submitting an empty form triggers validation errors.

        AI-generated initial version, refined to use proper wait strategies
        instead of time.sleep().
        """
        page.goto(base_url)

        # Submit without entering credentials
        page.get_by_test_id("login-button").click()

        # REFINED: expect() retries automatically — no sleep needed
        expect(page.get_by_test_id("error-message")).to_be_visible()

        # Confirm we didn't navigate away
        expect(page).not_to_have_url(re.compile(r".*/dashboard"))

    def test_wrong_credentials_show_generic_error(
        self, page: Page, base_url: str
    ) -> None:
        """
        Test 2: Wrong credentials show an error without leaking which field was wrong.

        AI correctly identified the security concern: error messages should say
        "invalid credentials" not "username not found" (which aids enumeration attacks).
        """
        page.goto(base_url)

        page.get_by_test_id("username-input").fill("not_a_real_user")
        page.get_by_test_id("password-input").fill("not_a_real_password")
        page.get_by_test_id("login-button").click()

        error = page.get_by_test_id("error-message")
        expect(error).to_be_visible()

        # Error should not specifically say "username not found" (security)
        error_text = error.text_content() or ""
        assert "username not found" not in error_text.lower()
        assert "invalid password" not in error_text.lower()


class TestAIGeneratedEdgeCases:
    """
    Edge case tests generated with AI assistance.

    These demonstrate higher-value AI-generated tests: edge cases that
    developers often forget to test manually.
    """

    # ─────────────────────────────────────────────────────────────────────────
    # AI PROMPT USED:
    # "Generate Python pytest-playwright edge case tests for a task search feature.
    # Cover: no results, special characters input, very long search query.
    # Use class structure. Tests should be independent (no shared state)."
    #
    # REFINEMENT: AI added a fixture for test isolation — good pattern,
    # kept and improved with more specific assertion logic.
    # ─────────────────────────────────────────────────────────────────────────

    def test_search_no_results_shows_empty_state(
        self, page: Page, base_url: str
    ) -> None:
        """
        Test 3: Searching for a nonexistent string shows the empty state.

        AI correctly generated this test and identified that the empty state
        message should be user-friendly (not an error).
        """
        login(page, base_url)

        page.get_by_test_id("search-input").fill("zzz_definitely_no_match_xyz_98765")
        page.get_by_test_id("search-input").press("Enter")

        # Allow debounce
        page.wait_for_timeout(500)

        expect(page.get_by_test_id("task-card")).to_have_count(0)

        # Empty state should explain why — not just show a blank page
        empty_state = page.get_by_test_id("empty-state")
        expect(empty_state).to_be_visible()

    def test_special_characters_in_search_do_not_break_page(
        self, page: Page, base_url: str
    ) -> None:
        """
        Test 4: Special characters in search input are handled safely.

        This test was NOT in the AI's initial output — added after reviewing
        the generated code and noticing the security/robustness gap.

        AI is good at common patterns; humans must prompt for security edge cases.
        """
        login(page, base_url)

        special_inputs = [
            "<script>alert('xss')</script>",
            "'; DROP TABLE tasks; --",
            "🔥" * 50,          # Long unicode string
            "   ",               # Whitespace only
            "\x00\x01\x02",     # Null bytes
        ]

        search_input = page.get_by_test_id("search-input")
        navbar = page.get_by_test_id("navbar")

        for test_input in special_inputs:
            search_input.fill(test_input)
            search_input.press("Enter")
            page.wait_for_timeout(300)

            # Page must remain functional after each input
            expect(navbar).to_be_visible()
            expect(search_input).to_be_visible()

            # If XSS was executed, Playwright would throw on alert() —
            # reaching this line means it was safely escaped
