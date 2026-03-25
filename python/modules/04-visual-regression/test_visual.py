"""
Module 04: Visual Regression Testing — Python

Demonstrates Playwright's visual regression capabilities using Python's
pytest-playwright integration. Screenshot comparisons work identically
to the TypeScript version — the API is the same, just with Python syntax.

Key concepts:
- expect(page).to_have_screenshot() for full-page comparisons
- expect(locator).to_have_screenshot() for component-level comparisons
- Masking dynamic content with the mask parameter
- Configuring pixel difference thresholds

FIRST RUN: Create baselines
    pytest test_visual.py --update-snapshots

SUBSEQUENT RUNS: Compare against baselines
    pytest test_visual.py

Note: Baselines are stored in a __snapshots__ directory next to this file.
Commit __snapshots__/ to version control.

Run:
    pytest python/modules/04-visual-regression/ --base-url=http://localhost:3000 -v
"""

import pytest
from playwright.sync_api import Page, expect


def login_as_user(page: Page, base_url: str) -> None:
    """Authenticate as the standard user and wait for the dashboard."""
    page.goto(base_url)
    page.get_by_test_id("username-input").fill("user")
    page.get_by_test_id("password-input").fill("user123")
    page.get_by_test_id("login-button").click()
    page.wait_for_url("**/dashboard")
    page.get_by_test_id("task-list").wait_for(state="visible")


class TestVisualRegression:
    """
    Visual regression tests using Playwright's screenshot comparison.

    These tests capture screenshots and compare them against stored baselines.
    Run with --update-snapshots to create or refresh baselines.
    """

    def test_login_page_matches_baseline(self, page: Page, base_url: str) -> None:
        """
        Test 1: Login page full-page screenshot comparison.

        The login page has no dynamic content, so we use a tight threshold.
        Any difference here indicates a real visual regression.
        """
        page.goto(base_url)
        page.wait_for_load_state("networkidle")

        expect(page).to_have_screenshot(
            "login-page-full.png",
            # 0.5% tolerance — login page has no dynamic content
            max_diff_pixel_ratio=0.005,
            full_page=True,
        )

    def test_dashboard_with_masked_dynamic_content(
        self, page: Page, base_url: str
    ) -> None:
        """
        Test 2: Dashboard screenshot with dynamic content masked.

        Dates, user-specific content, and IDs change on every run.
        Masking them allows stable visual comparisons of the static layout.
        """
        login_as_user(page, base_url)

        # Brief pause for animations to settle
        page.wait_for_timeout(500)

        expect(page).to_have_screenshot(
            "dashboard-masked.png",
            full_page=True,
            mask=[
                # Timestamps and dates that change each run
                page.get_by_test_id("task-due-date"),
                page.get_by_test_id("task-created-at"),
                # User-specific content
                page.get_by_test_id("user-avatar"),
                page.get_by_test_id("welcome-message"),
            ],
            # 2% tolerance after masking — covers minor rendering differences
            max_diff_pixel_ratio=0.02,
        )

    def test_task_card_component_matches_baseline(
        self, page: Page, base_url: str
    ) -> None:
        """
        Test 3: Component-level screenshot of a single task card.

        Scoping to a component gives clearer diffs (you can see exactly
        what changed) and allows tighter thresholds.
        """
        login_as_user(page, base_url)

        first_task_card = page.get_by_test_id("task-card").first()
        first_task_card.wait_for(state="visible")

        expect(first_task_card).to_have_screenshot(
            "task-card-component.png",
            mask=[first_task_card.get_by_test_id("task-due-date")],
            # Tight threshold for a small, isolated component
            max_diff_pixel_ratio=0.01,
        )

    def test_dark_theme_matches_baseline(self, page: Page, base_url: str) -> None:
        """
        Test 4: Dark theme screenshot comparison.

        Theme switching is a common source of visual regressions. A single
        CSS variable change ripples across the entire UI, making visual
        regression essential for validating theme consistency.
        """
        login_as_user(page, base_url)
        page.goto("/settings")

        # Activate dark theme
        body = page.locator("body")
        current_theme = body.get_attribute("data-theme")
        if current_theme != "dark":
            page.get_by_test_id("theme-toggle").click()
            # Allow CSS transitions to complete
            page.wait_for_timeout(300)

        expect(page).to_have_screenshot(
            "settings-dark-theme.png",
            full_page=True,
            # Slightly higher tolerance for dark themes — dark backgrounds
            # amplify sub-pixel rendering differences more than light ones
            max_diff_pixel_ratio=0.02,
        )
