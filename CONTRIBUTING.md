# Contributing

Thank you for contributing to the Playwright + AI Testing Showcase. This guide covers everything you need to set up a local development environment, add new tests or modules, and submit a pull request.

---

## Table of Contents

- [Local Development Setup](#local-development-setup)
- [Running the Demo App](#running-the-demo-app)
- [Running Tests](#running-tests)
- [Naming Conventions](#naming-conventions)
- [Adding Tests to an Existing Module](#adding-tests-to-an-existing-module)
- [Adding a New Module](#adding-a-new-module)
- [Updating Visual Regression Baselines](#updating-visual-regression-baselines)
- [Pull Request Process](#pull-request-process)
- [Code Style](#code-style)

---

## Local Development Setup

### Prerequisites

- Node.js 20+
- Python 3.11+
- npm (bundled with Node.js)
- pip (bundled with Python)

### First-time setup

```bash
# 1. Clone the repository
git clone https://github.com/chrisahunter/playwright-ai-testing-showcase.git
cd playwright-ai-testing-showcase

# 2. Install Node dependencies (root + demo app)
npm install
cd demo-app && npm install && cd ..

# 3. Install Playwright browsers
npx playwright install

# 4. Install Python dependencies
cd python && pip install -e ".[dev]" && cd ..

# 5. Verify the setup
npm run app:start &
npx playwright test --config=typescript/playwright.config.ts --project=chromium
```

All tests should pass. If any fail, check that the demo app is running on port 3000 (`curl http://localhost:3000/api/health`).

### Editor setup (VS Code)

Install the [Playwright Test for VS Code](https://marketplace.visualstudio.com/items?itemName=ms-playwright.playwright) extension. It provides:
- Inline test run buttons
- Test explorer panel
- Trace viewer integration
- Locator picker

For Python, install the [Pylance](https://marketplace.visualstudio.com/items?itemName=ms-python.vscode-pylance) extension for type-checking support with mypy.

---

## Running the Demo App

The demo app is an Express.js server at `demo-app/server.js`. When running Playwright tests, you typically do **not** need to start it manually — Playwright's `webServer` configuration in `typescript/playwright.config.ts` starts it automatically and waits for the health check before running any test.

To start it manually (e.g., for exploring the app in your browser):

```bash
# Option 1: npm script
npm run app:start

# Option 2: directly
cd demo-app && node server.js

# Option 3: Docker
npm run app:docker
```

The app runs at `http://localhost:3000`. Test users:

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Admin (full access) |
| `user` | `user123` | Standard user |
| `readonly` | `readonly123` | Read-only |

---

## Running Tests

```bash
# All TypeScript tests (all browsers)
npx playwright test --config=typescript/playwright.config.ts

# TypeScript — specific module
npx playwright test --config=typescript/playwright.config.ts typescript/modules/03-api-testing/

# TypeScript — specific browser
npx playwright test --config=typescript/playwright.config.ts --project=chromium

# TypeScript — specific file
npx playwright test --config=typescript/playwright.config.ts typescript/modules/01-setup-and-first-test/login.spec.ts

# TypeScript — with trace (useful for debugging)
npx playwright test --config=typescript/playwright.config.ts --trace=on

# Open Playwright UI mode (interactive test runner)
npx playwright test --config=typescript/playwright.config.ts --ui

# All Python tests
cd python && pytest

# Python — specific module
cd python && pytest modules/03-api-testing/

# Python — with verbose output
cd python && pytest -v

# All tests (TypeScript + Python)
npm run test:all
```

---

## Naming Conventions

### TypeScript

- Test files: `*.spec.ts` (e.g., `login.spec.ts`, `task-crud.spec.ts`)
- Page Object files: `*.page.ts` (e.g., `login.page.ts`, `dashboard.page.ts`)
- Fixture files: `*.fixture.ts` (e.g., `auth.fixture.ts`)
- Test IDs in HTML: use `data-testid` attributes (e.g., `data-testid="submit-button"`)
- Locator preference order: `getByRole` > `getByLabel` > `getByText` > `getByTestId` > CSS selector

### Python

- Test files: `test_*.py` (e.g., `test_login.py`, `test_task_crud.py`)
- Page Object files: `*_page.py` (e.g., `login_page.py`, `dashboard_page.py`)
- Test functions: `def test_<what>_<condition>()`  (e.g., `def test_login_with_valid_credentials()`)
- Class-based tests: `class Test<Feature>` (e.g., `class TestLogin`)

### Module directories

- Format: `NN-kebab-case-name/` (e.g., `07-performance-testing/`)
- Module numbers are zero-padded to two digits for consistent sort order
- READMEs are required for every module

### Git branches

- Feature branches: `feature/<short-description>` (e.g., `feature/add-performance-module`)
- Bug fixes: `fix/<short-description>` (e.g., `fix/visual-baseline-firefox`)
- Documentation: `docs/<short-description>` (e.g., `docs/update-contributing-guide`)

---

## Adding Tests to an Existing Module

1. **Find the right module.** Tests should live in the module that matches their primary technique. An API test that also verifies UI state belongs in Module 3 (API Testing), not Module 2.

2. **Use the shared fixtures and page objects.** Import from `typescript/fixtures/test-fixtures.ts` rather than creating new `beforeEach` blocks. If a page object for the target page doesn't exist, create one in `typescript/pages/` following the existing pattern.

3. **Write the test.**

```typescript
// typescript/modules/03-api-testing/my-new-test.spec.ts
import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Task creation via API', () => {
  test('creates a task and reflects it in the UI', async ({ apiContext, authenticatedPage }) => {
    // Seed via API
    const response = await apiContext.post('/api/tasks', {
      data: { title: 'New Task', status: 'todo', priority: 'high' },
    });
    expect(response.status()).toBe(201);

    // Verify in UI
    await authenticatedPage.reload();
    await expect(authenticatedPage.getByText('New Task')).toBeVisible();
  });
});
```

4. **Run only your new test to verify it passes:**

```bash
npx playwright test --config=typescript/playwright.config.ts modules/03-api-testing/my-new-test.spec.ts
```

5. **Run the full module to check for regressions:**

```bash
npx playwright test --config=typescript/playwright.config.ts typescript/modules/03-api-testing/
```

6. **Update the module's README** if the new test introduces a technique not already documented.

---

## Adding a New Module

New modules should be discussed in an issue before implementation. The module structure should follow this template:

```
typescript/modules/NN-module-name/
├── README.md               # Required: concept explanation + worked examples
├── *.spec.ts               # Test files (one per logical concern)
└── fixtures/               # Optional: module-specific fixtures if needed
```

### Module README template

Every module README should include:
1. **What this module teaches** (1 paragraph)
2. **Key concepts** (bullet list)
3. **Test files** (table: filename → what it tests)
4. **Running the tests** (code block)
5. **Key patterns** (worked examples from the actual test code)
6. **Further reading** (links to Playwright docs)

### Registering a new module

After creating the module directory and tests:

1. Update the learning path table in the root `README.md` with the new module's test count
2. Update the project structure section in the root `README.md`
3. Update the test coverage table with the actual test count (run `grep -r "test(" ... | wc -l`)

---

## Updating Visual Regression Baselines

Visual regression tests in Module 4 compare screenshots against committed baselines. When intentional UI changes are made, baselines need to be updated.

### Updating locally

```bash
# Update all baselines
npx playwright test --config=typescript/playwright.config.ts \
  typescript/modules/04-visual-regression/ \
  --update-snapshots

# Update a specific test's baseline
npx playwright test --config=typescript/playwright.config.ts \
  typescript/modules/04-visual-regression/dashboard-visual.spec.ts \
  --update-snapshots
```

Commit the updated `.png` files in `typescript/modules/04-visual-regression/__snapshots__/`.

### Updating via CI

Add the label `update-snapshots` to a pull request. The `visual-regression.yml` workflow will detect the label, run the update job, and commit the new baselines to the PR branch. Review the diff in the PR before merging.

### Baseline hygiene

- Baselines are OS-specific. Baselines generated on macOS will not match screenshots taken on Linux (the CI environment). Always use the CI-generated baselines as the source of truth.
- If you're seeing CI failures for visual tests that pass locally, run `npx playwright test --update-snapshots` in CI via the `update-snapshots` label rather than committing locally-generated baselines.

---

## Pull Request Process

1. **Branch from `main`** using the naming convention above.

2. **Ensure all tests pass locally** before opening a PR:
   ```bash
   npm run test:all
   ```

3. **Lint your code:**
   ```bash
   npm run lint                    # TypeScript
   cd python && ruff check . && mypy .  # Python
   ```

4. **Write a clear PR description** that includes:
   - What changed and why
   - Which module(s) are affected
   - How to test the change manually (if applicable)
   - Whether baselines need updating

5. **Keep PRs focused.** A PR that adds a new module should not also fix a bug in an unrelated module. Separate concerns make reviews faster and safer.

6. **Respond to review comments within 3 business days.** Stale PRs (no activity for 14 days) will be closed and can be reopened when you're ready to continue.

---

## Code Style

### TypeScript

- All test files use `strict` TypeScript — no `any` types.
- Locators use the preference order: `getByRole` > `getByLabel` > `getByText` > `getByTestId`. Avoid CSS selectors in tests; use `data-testid` attributes instead.
- No `waitForTimeout`. If you need to wait for something, wait for a specific condition (`waitForURL`, `waitForSelector`, `expect(locator).toBeVisible()`).
- No `test.only` in committed code. The CI config sets `forbidOnly: true` to enforce this.
- Fixtures use the `use()` pattern — teardown code goes after `await use(...)`.

### Python

- Black formatting (line length 100). Run `black .` before committing.
- Ruff linting. Run `ruff check .` and fix all warnings.
- Type annotations on all public methods and fixture functions.
- Use `pytest.mark.*` markers for all tests that belong to a category (see `pyproject.toml` for the registered markers).
