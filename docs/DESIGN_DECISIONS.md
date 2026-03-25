# Design Decisions

This document explains the architectural choices made in the Playwright + AI Testing Showcase. It's intended for engineers who want to understand the "why" behind the structure, and for teams adapting these patterns to their own projects.

---

## 1. Dual-Language Implementation (TypeScript + Python)

**Decision:** Maintain both a TypeScript suite and a Python suite covering the same application.

**Why:** The patterns this repo teaches — Page Object Model, fixture composition, API testing, visual regression — are framework-agnostic. Engineers who will eventually migrate between tools, onboard onto a multi-language team, or mentor colleagues in a different stack benefit from seeing the same concept implemented in both languages.

TypeScript is the primary implementation. It's where new modules are written first, and it covers the full module set with 84 tests. The Python suite (26 tests via pytest-playwright) mirrors the most transferable modules (01–05) and serves two audiences: teams whose existing infrastructure is Python-first, and TypeScript engineers who need to read or contribute to Python test suites.

**Tradeoff accepted:** Maintaining parity between two suites adds maintenance cost. The Python suite does not implement every TypeScript test — it covers representative cases in each module rather than aiming for one-to-one coverage. This is a deliberate choice to keep the Python suite maintainable without a dedicated Python maintainer.

---

## 2. Self-Contained Demo Application

**Decision:** Test against a dedicated Express.js application (`demo-app/server.js`) rather than an external website.

**Why:**

1. **Reproducibility.** Tests against external sites (e.g., a public demo, a staging environment) are flaky by nature. Page layout changes, authentication flows expire, rate limits kick in, and third-party services go down. A local app eliminates all of these variables.
2. **Control.** The demo app can expose exactly the scenarios needed for teaching — role-based access, error states, empty states, admin-only routes — without depending on a production system providing those conditions at test time.
3. **CI-friendliness.** The app starts in under 2 seconds and has no external dependencies (no database, no network calls). This makes CI reliable and fast regardless of where the runner is executing.
4. **Single-file design.** The entire server — routes, HTML, CSS, JavaScript, middleware — lives in one `server.js` file. This makes it trivially readable for engineers who just want to understand what the app does without navigating a project structure.

**Tradeoff accepted:** The demo app is not realistic in its server-side complexity. Real applications have databases, auth services, environment configuration, and deployment pipelines. Module 6 (CI/CD Integration) addresses the gap by covering how to apply these patterns to real applications, including environment variable handling, dynamic base URLs, and secrets management.

---

## 3. Page Object Pattern vs. Component Model

**Decision:** Use Page Objects as the primary abstraction layer, not a lower-level component model.

**Page Objects** encapsulate a full page's locators, navigation methods, and action sequences (e.g., `loginPage.loginAs('admin', 'admin123')`). They're the most widely understood pattern in the industry and translate directly to conversations between QA and developers.

**Component models** go a level deeper, encapsulating individual UI components (e.g., a `TaskCard` component, a `Modal` component). They're more granular and more reusable across pages — a `Modal` page object can be used in any test that opens a modal — but they add indirection that makes tests harder to read for engineers unfamiliar with the abstraction.

**When to use each:**

- Use Page Objects (this repo's approach) when: the application is moderately complex, tests are page-scoped, and the team is of mixed experience levels. Page Objects are immediately readable even to engineers unfamiliar with the pattern.
- Use component models when: the UI is component-driven (e.g., React + Storybook), components are reused extensively across pages, and the team has the discipline to maintain multiple layers of abstraction.

The two approaches are not mutually exclusive. A common production pattern is Page Objects that delegate to component objects for shared UI elements. The Page Object layer in this repo (`typescript/pages/`) could be extended with component objects without changing the test API.

---

## 4. Fixture Scoping Strategy

**Decision:** Use `test`-scoped fixtures for all page objects and browser state. Use `storageState` (not repeated login flows) for authenticated test scenarios.

**Fixture scope options in Playwright:**

- `"test"` scope (default): A new fixture instance is created for each test. This is the safest option for test isolation — no state bleeds between tests.
- `"worker"` scope: A single instance is shared across all tests in the same worker process. Faster, but requires that the fixture be stateless or that all tests leave it in the same state they found it.

This repo uses `"test"` scope for everything. The main reason is pedagogical: `test`-scoped fixtures are easier to reason about, and the performance cost of creating a new page object per test is negligible. For real production suites with hundreds of tests, `"worker"`-scoped database seeding fixtures (for expensive setup operations) are worth the added complexity — Module 6 discusses this tradeoff.

**Authentication strategy:** Rather than logging in via the UI before every test that requires authentication (which adds ~500ms per test and introduces flakiness if the login page changes), the global setup (`typescript/global-setup.ts`) performs a single login per role and saves the resulting browser storage state to disk. Authenticated fixtures (`authenticatedPage`, `adminAuthenticatedPage`) restore this state via `browser.newContext({ storageState })`, bypassing the login flow entirely. This pattern is documented in the [Playwright auth guide](https://playwright.dev/docs/auth).

---

## 5. Module Structure: Progressive, Self-Contained, Independent

**Decision:** Each module is a self-contained directory with its own `README.md`, test files, and no undeclared dependencies on other modules.

**Why self-contained:** An engineer working on Module 3 (API Testing) should not need to understand Module 2's fixtures to run the tests. Each module imports from the shared `typescript/fixtures/` and `typescript/pages/` directories (which are stable, versioned abstractions), but does not depend on test files or setup logic from sibling modules.

**Why progressive:** The modules are ordered by conceptual dependency. You need to understand locators (Module 1) before you can design a Page Object (Module 2). You need Page Objects before you can write clean API tests that also verify UI state (Module 3). The ordering is not arbitrary — it maps to how most engineers actually learn Playwright.

**Why the module README matters:** Each module's README is not just documentation — it's the lesson plan. It explains the concept, provides worked examples, and links directly to the test files that demonstrate the concept in practice. An engineer who reads the README and then reads the tests has everything they need to apply the pattern to their own project.

---

## 6. AI Augmentation Philosophy

**Decision:** Position AI tools as accelerators for test creation, not as test generators that operate without review.

The central challenge with AI in test engineering is that it's very good at producing test-shaped code that doesn't actually test anything. A test that calls a method, checks that it doesn't throw, and then asserts `true` will pass 100% of the time and catch 0% of regressions. AI tends to generate this kind of test when given vague prompts or when it lacks enough context about the application.

Module 5's approach:

1. **Specific prompts with real HTML context.** Vague prompts ("write tests for the login page") produce vague tests. Prompts that include the actual HTML, name the patterns to use, and describe the acceptance criteria produce tests worth reviewing.
2. **AI for the mechanical work.** Generating locators from HTML, creating `test.each` data tables, converting manual test scripts to Playwright — these are tasks where AI saves significant time with low risk.
3. **Engineers for the judgment work.** What to test, how to assert it, what constitutes a meaningful failure — these require understanding the application's risk surface that AI does not have.
4. **Mandatory review.** Every AI-generated test in Module 5 is reviewed and refined before being committed. The module documents what was changed and why.

This philosophy is documented explicitly in the module README because teams adopting AI tools often drift toward using AI output without review. The explicit framing is a guardrail.

---

## 7. Visual Regression Strategy

**Decision:** Full-page screenshots for page-level regression, element-scoped screenshots for component-level regression. Separate CI workflow for visual checks. Threshold tuning per screenshot rather than globally.

**Full-page vs. element-scoped:** Full-page screenshots catch layout shifts, overflow issues, and cross-component interactions. Element-scoped screenshots are more stable (less affected by unrelated page changes) and more useful for component libraries. Module 4 uses both, teaching engineers when each is appropriate.

**Separate CI workflow:** Visual regression checks run in `visual-regression.yml`, which runs only on PRs. Main-branch pushes run the full test suite (including visual checks) but only fail the build on assertion failures, not on expected visual diffs during development. This prevents the common problem where a legitimate visual change causes a CI failure that blocks unrelated work.

**Threshold tuning:** A global pixel-difference threshold that works for a simple login page will generate false positives on a data-dense dashboard with dynamic content. Per-screenshot thresholds (set via `toHaveScreenshot` options) let engineers calibrate tolerance to the actual variability of each component.

**Baseline management:** Baselines are committed to the repository. The `update-snapshots` PR label triggers a dedicated CI job that updates baselines and adds them to the PR, so baseline updates have their own review step rather than being silently bundled into feature PRs.

---

## 8. Accessibility Testing with @axe-core/playwright

**Decision:** Use `@axe-core/playwright` for automated WCAG compliance checks, integrated into Module 4 alongside visual regression.

axe-core is the industry standard for automated accessibility auditing. Integrating it into the Playwright test suite (rather than running it as a separate tool) means:

1. Accessibility checks run on every CI run alongside other tests — they're not a separate audit step that gets skipped when deadlines are tight.
2. Failures are surfaced with the same traceability as other test failures: failure message, screenshot, and trace are all available.
3. The same locators used in functional tests can be used to scope accessibility checks to specific components.

Module 4 uses `toHaveNoViolations()` as a smoke check against the full page and demonstrates how to scope checks to specific ARIA roles for more granular coverage. The module uses WCAG 2.1 AA as the standard, which is the most widely required level for enterprise applications.

**Limitation:** axe-core catches automated violations (missing alt text, insufficient color contrast, unlabeled form elements) but cannot test all WCAG criteria — keyboard navigation, screen reader compatibility, and focus management require manual testing or specialized tooling. Module 4's README documents this limitation explicitly.

---

## 9. CI Design: Browser Matrix, Sharding, and Separate Visual Workflow

**Decision:** 3-browser × 3-shard matrix on main/release pushes; Chromium-only on feature branch PRs; visual regression in a separate workflow.

**Browser matrix rationale:** Cross-browser testing is where Playwright has a clear advantage over Cypress (which has limited Firefox support and no WebKit). The CI matrix runs Chromium, Firefox, and WebKit on pushes to main and release branches to ensure no browser-specific regressions slip through. Feature branch PRs run Chromium only (3 shards) for fast feedback — the full cross-browser run is triggered when code merges to main.

**Sharding rationale:** Sharding splits the test suite across parallel runners. With 3 shards per browser and 9 total workers on a full run, wall-clock time is roughly ⅓ of a single-runner run. The shard count (3) was chosen to balance parallelism against GitHub Actions runner startup overhead — beyond 4–5 shards per browser, startup overhead dominates over test time for a suite of this size.

**Blob report merging:** Each shard uploads a blob report. A dedicated `merge-reports` job (which runs after all shards complete, regardless of pass/fail) combines them into a single HTML report and publishes it. This gives a complete view of all failures across all shards in one place, rather than requiring engineers to download and correlate multiple artifact files.

**Separate visual regression workflow:** Visual regression results are highly environment-sensitive — font rendering, anti-aliasing, and color profile differences between runner OS versions can cause spurious failures. Running visual checks in a dedicated workflow with a pinned runner OS (`ubuntu-22.04` rather than `ubuntu-latest`) reduces false positives from environment drift. It also allows visual baseline updates to be handled via a separate PR review process.
