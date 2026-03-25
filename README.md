# Playwright + AI Testing Showcase

![Playwright](https://img.shields.io/badge/Playwright-1.50+-45ba4b?style=flat-square&logo=playwright)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?style=flat-square&logo=typescript)
![Python](https://img.shields.io/badge/Python-3.11+-blue?style=flat-square&logo=python)
![CI](https://img.shields.io/github/actions/workflow/status/chrisahunter/playwright-ai-testing-showcase/playwright.yml?style=flat-square&label=CI)
![Tests](https://img.shields.io/badge/tests-110-blue?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)

> A progressive learning path and reference implementation for modern Playwright testing — from fundamentals through AI-augmented test generation with Claude Code and GitHub Copilot.

---

## Why This Project

This repo is a teaching-oriented reference designed for SDET teams adopting Playwright. Every pattern here — Page Object Model, custom fixtures, API interception, visual regression, CI sharding — reflects real decisions made on real projects. Rather than a collection of toy examples, the test suite runs against a self-contained Express application with authentication, CRUD operations, role-based access, and an admin panel, giving you a realistic target that behaves like production software.

Every module is self-contained with its own README, runnable tests, and progressive difficulty. You can work through them sequentially over six weeks, or drop into any module independently — each one stands alone with no undeclared dependencies on earlier modules. The TypeScript and Python suites cover the same application with equivalent coverage, so teams can compare implementation choices across languages and adopt whichever fits their stack.

The AI-augmented testing module (Module 5) reflects how modern QE teams should be using AI tools — not as a replacement for test thinking, but as an accelerator for test creation and maintenance. Writing a test still requires understanding what to cover, what edge cases matter, and how to structure assertions. AI handles the mechanical parts: generating locator-first Page Objects from HTML, drafting parametrized data sets, converting manual test scripts to Playwright, and proposing coverage gaps. This repo was built from direct experience mentoring SDETs in Claude Code, GitHub Copilot, and Playwright, and Module 5 includes the actual prompt templates used in those sessions.

---

## Learning Path

```
Module 1 ──▶ Module 2 ──▶ Module 3 ──▶ Module 4 ──▶ Module 5 ──▶ Module 6
Setup &      Page Objects  API Testing   Visual       AI-Augmented  CI/CD
First Test   & Fixtures                  Regression   Testing       Integration
(14 tests)   (18 tests)   (26 tests)    (18 tests)   (8 tests)     (guide)
    │                                                      │
    └──────────── Fundamentals ────────────────┘  └── Advanced ──┘
```

| Module | Focus | Key Concepts | Tests |
|--------|-------|-------------|-------|
| **01 — Setup & First Test** | Playwright fundamentals | `page.goto`, `locator`, `expect`, screenshots, multi-browser config | 14 |
| **02 — Page Objects & Fixtures** | Test architecture | Page Object Model, `test.extend`, fixture scoping, auth state | 18 |
| **03 — API Testing** | Network layer | `APIRequestContext`, route interception, mocking, request/response inspection | 26 |
| **04 — Visual Regression** | UI stability | `toHaveScreenshot`, baseline management, `@axe-core/playwright`, WCAG compliance | 18 |
| **05 — AI-Augmented Testing** | AI workflows | Claude Code prompts, Copilot integration, test generation, coverage gap analysis | 8 |
| **06 — CI/CD Integration** | Production pipeline | GitHub Actions matrix, sharding, artifact management, GitHub Pages reports | guide |

**Total: 84 TypeScript + 26 Python = 110 tests**

---

## For Mentors

This section is for engineering leads, QE managers, and senior SDETs who want to use this repo as a structured onboarding program for their teams.

### 6-Week Onboarding Schedule

| Week | Module | Goal | Deliverable |
|------|--------|------|-------------|
| 1 | Module 1 | Get oriented in Playwright: navigation, locators, assertions, and running tests locally | Write 2 new tests for a page of their choice |
| 2 | Module 2 | Understand Page Object Model and fixtures | Refactor a copy-paste `beforeEach` block into a custom fixture |
| 3 | Module 3 | Add API testing and network interception to the toolkit | Write an API test that seeds data and then verifies UI state |
| 4 | Module 4 | Understand visual regression and accessibility | Update a baseline, then add an axe-core accessibility check |
| 5 | Module 5 | Use Claude Code or Copilot to generate a Page Object and test suite | Generate a POM using a provided prompt template, review it critically |
| 6 | Module 6 | Understand CI/CD and sharding in production | Add this project to a fork's CI and make it pass |

### Assigning Modules by SDET Level

**Junior SDETs (< 1 year):** Start at Module 1. Do not skip. The fixture and POM concepts in Module 2 are the most important skills to build early — rushing to Module 5 without this foundation creates engineers who generate tests they cannot debug.

**Mid-level SDETs (1–3 years, familiar with Selenium/Cypress):** Start at Module 2. Skim Module 1 but make sure they understand how Playwright's auto-waiting differs from explicit waits. Spend extra time on Module 3 — API testing + interception is where Playwright pulls ahead of Cypress.

**Senior SDETs / those with Playwright experience:** Modules 1–3 are optional. Focus on Modules 4–6 for depth on visual regression, AI tooling, and CI architecture. Use Module 5 as a forcing function to establish team-level AI prompting conventions.

### Skipping Modules for Experienced Engineers

Experienced engineers can skip Module 1 if they can pass this quick check: "Write a test that navigates to `/login`, fills in credentials using `getByRole`, submits the form, and asserts the URL changes to `/dashboard`." If they can do this without referring to docs, Module 1 is review. If they reach for `$('input[type=password]')`, start from Module 1.

### Using Module 5 for Team Workshops

Module 5 is designed for a 90-minute team workshop:

1. **Context (15 min):** Discuss why AI accelerates test creation but doesn't replace test thinking. What does a "good" test look like vs. what AI tends to generate?
2. **Live demo (20 min):** Use the Claude Code workflow from the module README to generate a Page Object from the demo app's HTML in real time. Show the output before and after refinement.
3. **Hands-on (40 min):** Each participant picks a page in the demo app, uses the provided prompt templates to generate tests, and presents their results.
4. **Retrospective (15 min):** What did AI get right? What needed fixing? What prompt improvements would help?

### Assessment Criteria

| Module | Pass Criteria |
|--------|---------------|
| 1 | Tests run locally, all assertions pass, no hardcoded `waitForTimeout` |
| 2 | Page Object has no test logic; fixtures use `use()` pattern; tests are isolated |
| 3 | API tests use `APIRequestContext` (not `fetch`); mocks are cleaned up after each test |
| 4 | Baseline screenshots are committed; accessibility test uses `toHaveNoViolations` |
| 5 | AI-generated code is critically reviewed and refined, not used as-is |
| 6 | CI passes on a fork; sharding is configured; reports are uploaded as artifacts |

See [docs/FOR_MENTORS.md](docs/FOR_MENTORS.md) for the full mentoring guide including discussion questions, common pitfalls, and metrics for tracking SDET growth.

---

## Quick Start

```bash
# Clone and install
git clone https://github.com/chrisahunter/playwright-ai-testing-showcase.git
cd playwright-ai-testing-showcase
npm install

# Install demo app dependencies
cd demo-app && npm install && cd ..

# Install Playwright browsers
npx playwright install

# Start the demo app (optional — Playwright's webServer config handles this automatically)
npm run app:start &

# Run all TypeScript tests
npx playwright test --config=typescript/playwright.config.ts

# Run all Python tests
cd python && pip install -e . && pytest

# Run all tests (TypeScript + Python)
npm run test:all

# Run a specific module
npx playwright test --config=typescript/playwright.config.ts typescript/modules/01-setup-and-first-test/

# Run on a specific browser
npx playwright test --config=typescript/playwright.config.ts --project=firefox

# Open the HTML report after a run
npx playwright show-report
```

---

## Demo Application

The demo app is a self-contained Express.js application at `demo-app/server.js` that serves as the test target for every module. It runs on port 3000 and includes:

| Route | Description |
|-------|-------------|
| `/login` | Authentication form with session cookies |
| `/dashboard` | Task list with create, edit, delete, and status filtering |
| `/admin` | Admin-only panel with user management (role-gated) |
| `/settings` | User profile and account settings |
| `/api/tasks` | REST API for task CRUD operations |
| `/api/users` | REST API for user management (admin only) |
| `/api/health` | Health check endpoint used by Playwright's `webServer` config |

Three built-in users cover the role scenarios:

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Full access including admin panel |
| `user` | `user123` | Standard user — dashboard and settings |
| `readonly` | `readonly123` | Read-only — no create/edit/delete |

The app is intentionally self-contained: no database, no external services, no environment secrets. It starts in under 2 seconds, making it CI-friendly. Playwright's `webServer` configuration in `typescript/playwright.config.ts` starts it automatically before any test run and waits for the health check to pass — you never need to start it manually.

---

## Project Structure

```
playwright-ai-testing-showcase/
├── demo-app/                              # Express.js test target application
│   ├── server.js                          # Single-file server with embedded HTML/CSS/JS
│   ├── Dockerfile                         # Container packaging for CI environments
│   └── package.json
├── typescript/                            # TypeScript test suite (84 tests)
│   ├── modules/
│   │   ├── 01-setup-and-first-test/       # Playwright fundamentals (14 tests)
│   │   ├── 02-page-objects-and-fixtures/  # POM pattern + custom fixtures (18 tests)
│   │   ├── 03-api-testing/                # API testing + mocking + interception (26 tests)
│   │   ├── 04-visual-regression/          # Screenshots + accessibility (18 tests)
│   │   ├── 05-ai-augmented-testing/       # Claude Code + Copilot workflows (8 tests)
│   │   └── 06-ci-cd-integration/          # CI/CD setup guide (no tests — prose only)
│   ├── pages/                             # Shared Page Object classes
│   │   ├── login.page.ts
│   │   ├── dashboard.page.ts
│   │   ├── admin.page.ts
│   │   ├── profile.page.ts
│   │   └── settings.page.ts
│   ├── fixtures/                          # Custom test fixtures + auth state management
│   │   ├── test-fixtures.ts               # Composed fixture export (page objects + auth + API)
│   │   └── auth.fixture.ts                # Global setup for storageState auth files
│   └── playwright.config.ts              # Multi-browser, multi-device config with webServer
├── python/                               # Python equivalent tests (26 tests)
│   ├── modules/                          # Mirrors TypeScript module structure
│   ├── pages/                            # Python Page Object classes
│   └── conftest.py                       # pytest-playwright fixtures
├── docs/
│   ├── ai-workflows/                     # AI prompt templates and workflow guides
│   ├── FOR_MENTORS.md                    # 6-week onboarding program + assessment rubrics
│   └── DESIGN_DECISIONS.md              # Architectural rationale for key choices
├── .github/workflows/
│   ├── playwright.yml                    # Main CI: 3-browser matrix + 3-shard parallelism
│   └── visual-regression.yml             # PR-only visual diff checks with baseline management
└── package.json                          # Root scripts: test:ts, test:py, test:all, app:start
```

---

## Test Coverage by Module

| Module | TypeScript | Python | Total | Key Techniques |
|--------|-----------|--------|-------|----------------|
| 01 — Setup & First Test | 14 | 6 | 20 | Navigation, locators, assertions, screenshots |
| 02 — Page Objects & Fixtures | 18 | 6 | 24 | POM, `test.extend`, auth state, fixture composition |
| 03 — API Testing | 26 | 6 | 32 | `APIRequestContext`, route interception, mocking |
| 04 — Visual Regression | 18 | 4 | 22 | `toHaveScreenshot`, axe-core, WCAG 2.1 AA |
| 05 — AI-Augmented Testing | 8 | 4 | 12 | Claude Code, Copilot, prompt templates |
| 06 — CI/CD Integration | 0 | 0 | — | Guide only (see `.github/workflows/`) |
| **Total** | **84** | **26** | **110** | |

---

## AI-Augmented Testing (Module 5 Highlight)

Module 5 is the differentiating section of this repo — it documents the practical workflows for using AI tools in a professional test engineering context, not just the theoretical case.

### What's Covered

- **Claude Code workflow:** Step-by-step guide for analyzing a live page, capturing HTML context, and generating production-quality Page Objects and test suites. Includes the exact prompts used in real mentoring sessions.
- **GitHub Copilot integration:** How to use Copilot effectively in VS Code for test completion, test data generation, and refactoring suggestions — and crucially, when to override it.
- **4 ready-to-use prompt templates:**
  1. Page Object generation from HTML
  2. Test suite generation from a requirements list
  3. Coverage gap analysis given an existing suite
  4. Converting a manual test script to Playwright
- **Critical review framework:** How to evaluate AI-generated tests for correctness, maintainability, and false confidence. AI can generate tests that pass but don't actually assert anything meaningful.

### The Core Philosophy

AI tools make the *creation* of tests faster. They do not make the *thinking* easier — that still requires an engineer who understands the application, the risk surface, and what a meaningful assertion looks like. The module is structured to teach this distinction explicitly.

See [typescript/modules/05-ai-augmented-testing/README.md](typescript/modules/05-ai-augmented-testing/README.md) for the full guide.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Test framework (TS) | Playwright | 1.50+ |
| Test framework (Python) | pytest-playwright | 0.5+ |
| Language (tests) | TypeScript | 5.x |
| Language (tests) | Python | 3.11+ |
| Test runner (Python) | pytest | 8.x |
| Accessibility | @axe-core/playwright | — |
| Demo app | Express.js | 4.x |
| CI/CD | GitHub Actions | — |
| Report hosting | GitHub Pages | — |
| Linting (TS) | ESLint | — |
| Linting (Python) | Ruff + Black + mypy | — |

---

## CI/CD Pipeline

Two GitHub Actions workflows handle test execution:

**`playwright.yml` — Main test suite**

Runs on every push to `main` and `release/**`, and on all pull requests. Uses a 3×3 matrix (3 browsers × 3 shards) for a total of 9 parallel workers on full runs, reducing wall-clock time significantly. PRs targeting feature branches run Chromium-only for fast feedback (< 5 minutes). After all shards complete, a merge job combines blob reports into a single HTML report, posts a pass/fail summary comment on the PR, and publishes the report to GitHub Pages on main-branch pushes.

**`visual-regression.yml` — Visual diff checks**

Runs on pull requests only. Compares screenshots against committed baselines and fails if any diff exceeds the configured threshold. Includes a separate job for updating baselines via a PR label (`update-snapshots`), so baseline updates have their own review flow rather than being mixed into feature PRs.

For full CI setup details, see [typescript/modules/06-ci-cd-integration/README.md](typescript/modules/06-ci-cd-integration/README.md).

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add modules, add tests to existing modules, and run the full local dev setup.

## License

MIT — see [LICENSE](LICENSE)
