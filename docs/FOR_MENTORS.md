# For Mentors: Using This Repo as a Team Onboarding Program

This guide is for engineering leads, QE managers, and senior SDETs who want to use this repo to onboard their teams onto Playwright. It covers the full 6-week program, assessment criteria for each module, discussion questions for team workshops, common pitfalls and how to address them, and metrics for tracking SDET growth.

---

## Why a Structured Program Instead of Self-Study

Self-study works for engineers who already know what they don't know. For engineers new to Playwright — especially those migrating from Selenium or Cypress — the hardest part isn't learning the API, it's building the right mental model for *why* Playwright's architecture is different, and what good test design looks like in this context.

This program is structured around that mental model:

1. **Weeks 1–2** build the foundation: how Playwright navigates, waits, locates elements, and how to structure tests at scale using POM and fixtures.
2. **Weeks 3–4** add depth: API testing, network interception, visual regression, and accessibility — the capabilities that differentiate Playwright from simpler tools.
3. **Weeks 5–6** build leadership: AI-augmented workflows and CI/CD — the skills that let an SDET lead a team, not just write tests.

The program works for both 1:1 mentoring and team cohorts. Team cohorts benefit from the workshop format in Week 5 (AI tooling) and benefit from discussing each module's discussion questions together.

---

## 6-Week Onboarding Schedule

### Week 1 — Setup & First Test (Module 1)

**Goal:** Get the engineer oriented in Playwright. They should be able to write a basic test from scratch by end of week.

**Assignment:**
1. Complete the module README
2. Read and run all 14 tests — understand what each one asserts and why
3. **Deliverable:** Write 2 new tests for a page of their choosing from the demo app. The tests must use `getByRole` or `getByLabel` for locators (no CSS selectors), and must assert something meaningful about page state after an action.

**Mentor check-in agenda (30 min):**
- Walk through their two tests together. Key questions: "What is this assertion actually verifying? What would make this test fail?"
- Review their locator choices. If they used `page.locator('.btn-primary')`, ask why and introduce the locator preference hierarchy.
- Ask: "What happens if the login page takes 5 seconds to load? How does Playwright handle that?" — introduce auto-waiting.

**Common issues at this stage:**
- Using `waitForTimeout` — explain that this is a test smell, not a solution
- Asserting `page.url()` with `===` instead of `toHaveURL()` — explain why Playwright matchers are better than manual assertions
- Not understanding the difference between a locator and an element handle

---

### Week 2 — Page Objects & Fixtures (Module 2)

**Goal:** The engineer understands why Page Objects exist, can write one from scratch, and understands Playwright's fixture system at a conceptual level.

**Assignment:**
1. Read the module README thoroughly — the POM section especially
2. Read `typescript/fixtures/test-fixtures.ts` and `typescript/fixtures/auth.fixture.ts`
3. **Deliverable:** Take the tests they wrote in Week 1 and refactor them to use a Page Object. The Page Object must live in a new file in `typescript/pages/`, and the test file must import from `typescript/fixtures/test-fixtures.ts`.

**Mentor check-in agenda (30 min):**
- Review the Page Object they created. Key questions: "What belongs in a Page Object? What doesn't?" — Look for test assertions in the Page Object (they shouldn't be there) and for page navigation logic in the test file (it should be in the Page Object).
- Ask them to explain the `use()` pattern in fixtures. If they can't, work through it together on the whiteboard.
- Introduce the concept of storageState — "Why do we not log in via the UI for every authenticated test?"

**Common issues at this stage:**
- Putting assertions inside Page Objects — explain that Page Objects should describe *what the page can do*, not *what state it should be in*
- Confusing `test.extend` with `beforeEach` — these solve the same problem differently; fixtures are composable and type-safe
- Not understanding why `test`-scoped fixtures are safer than `worker`-scoped for beginners

---

### Week 3 — API Testing (Module 3)

**Goal:** The engineer can write API tests using `APIRequestContext`, understands route interception, and knows when to use API calls instead of UI interactions for test setup.

**Assignment:**
1. Read the module README, focusing on the API testing vs. UI testing tradeoffs section
2. Run all 26 tests and trace through at least 2 using Playwright's trace viewer
3. **Deliverable:** Write a test that: (a) seeds a task via API, (b) navigates to the dashboard UI, (c) verifies the task is visible, (d) deletes the task via API in teardown (after `use()`).

**Mentor check-in agenda (30 min):**
- Review their test. Key question: "Why did we create the task via API instead of via the UI?" — The answer involves speed, isolation, and not testing the creation flow in a test about visibility.
- Ask them to explain route interception: "When would you intercept a network request instead of calling the real API?"
- Show them a trace file from a failing test — make sure they know how to navigate traces.

**Common issues at this stage:**
- Using `page.evaluate(() => fetch(...))` instead of `APIRequestContext` — explain why `APIRequestContext` is better (it's inspectable, it handles auth headers, it's type-safe)
- Forgetting to clean up test data — introduce the teardown pattern
- Over-mocking: intercepting everything instead of only the things that need to be controlled

---

### Week 4 — Visual Regression Testing (Module 4)

**Goal:** The engineer understands when visual regression adds value, how to manage baselines responsibly, and how to use axe-core for accessibility checks.

**Assignment:**
1. Read the module README — pay attention to the threshold and baseline sections
2. Run the visual regression tests locally. If any fail due to OS differences (expected), use `--update-snapshots` to generate local baselines.
3. **Deliverable:** Add an axe-core accessibility check to one of the tests they wrote in Week 1 or 2. Fix any violations found. Document what you found and what you fixed in a comment in the test.

**Mentor check-in agenda (30 min):**
- Ask: "What does a visual regression test catch that a functional test doesn't?" — Look for understanding of unintended style changes, layout shifts, component regressions.
- Review the accessibility check they wrote. Did they use `toHaveNoViolations()` correctly? Did they scope it to the right element?
- Discuss threshold tuning: "When would you use a pixel tolerance > 0?"

**Common issues at this stage:**
- Using full-page screenshots for everything — explain when element-scoped screenshots are more appropriate
- Committing OS-specific baselines — explain why CI baselines are the source of truth
- Treating accessibility checks as "checkbox compliance" — discuss what axe-core catches and what it doesn't

---

### Week 5 — AI-Augmented Testing (Module 5)

**Goal:** The engineer can use Claude Code or Copilot effectively for test generation, understands the quality bar for AI output, and can review AI-generated tests critically.

**Assignment:**
1. Read the full module README — all prompt templates and the critical review section
2. **Deliverable:** Use one of the prompt templates to generate a Page Object for a page they haven't written a POM for yet. Review the output, document what needed to change, and submit both the AI output and the final version in their PR.

**Team workshop format (recommended for cohorts — 90 min):**

*Part 1: Context (15 min)*
- Discussion: "What problem does AI tooling solve for us? What problems does it not solve?"
- Key framing: AI eliminates mechanical work. It doesn't understand your application's risk surface.

*Part 2: Live demo (20 min)*
- Mentor uses the Claude Code workflow from the module README in real time on the demo app
- Generate a Page Object for the Settings page — show the raw output before and after refinement
- Point out specific things that needed fixing: overly verbose locators, missing type annotations, test data hardcoded instead of parameterized

*Part 3: Hands-on (40 min)*
- Each participant picks a page in the demo app they haven't tested yet
- Uses the POM generation prompt template to generate tests
- Reviews the output and refines it

*Part 4: Retrospective (15 min)*
- What did AI get right without any refinement?
- What needed the most work?
- What prompt improvements would have produced better output?
- Compile agreed-upon prompt improvements as team standards

**Mentor check-in agenda (30 min):**
- Review the AI output vs. final version comparison in their deliverable. Key question: "What did you catch that the AI got wrong?"
- Discuss where they'd draw the line on AI usage in production work.
- Introduce the concept of "prompt engineering as a team skill" — consistent prompts across a team produce consistent output.

**Common issues at this stage:**
- Accepting AI output without review — examine specific assertions together and ask "what would make this test fail?"
- Using AI for test strategy decisions (what to test) rather than just test creation (how to write it)
- Not capturing refined prompts for team reuse

---

### Week 6 — CI/CD Integration (Module 6)

**Goal:** The engineer understands how to run Playwright tests in CI, configure browser matrices and sharding, and manage test artifacts.

**Assignment:**
1. Read the module README and both workflow files in `.github/workflows/`
2. **Deliverable:** Fork the repo, enable GitHub Actions on the fork, and make the CI pipeline pass. Submit a screenshot of a successful pipeline run.

**Mentor check-in agenda (30 min):**
- Review the CI run together. Ask: "Why do we run 3 shards per browser instead of 1?"
- Discuss the PR vs. main branch CI strategy: "Why run only Chromium on feature branch PRs?"
- Ask: "What happens when a visual regression test fails on CI but passes locally?"
- Introduce the team's actual CI setup and map the patterns from Module 6 to it.

**Common issues at this stage:**
- Not understanding why CI uses 1 worker (`workers: 1`) while local uses auto — explain resource contention in shared runners
- Not understanding blob reports and the merge step — trace through the workflow YAML together
- Confusing `npx playwright install` with `npm install` — explain that browser binaries are separate from Node dependencies

---

## Assessment Rubric

Use this rubric for end-of-module check-ins or quarterly reviews. Each criterion uses a 1–4 scale:

- **1 — Needs guidance:** Can't complete the task without significant help
- **2 — Developing:** Completes the task with minor guidance, some misconceptions remain
- **3 — Proficient:** Completes the task independently, demonstrates solid understanding
- **4 — Advanced:** Completes the task and can explain tradeoffs, teach others, or extend the pattern

| Skill | Module | Criteria |
|-------|--------|----------|
| Locator strategy | 1 | Uses `getByRole`/`getByLabel` by default; knows when to fall back to `getByTestId`; never uses `$('.class')` |
| Auto-waiting | 1 | No `waitForTimeout`; waits for specific conditions; understands why Playwright's auto-wait works |
| Page Object design | 2 | No assertions in POMs; actions are atomic; POMs are composable |
| Fixture composition | 2 | Uses `test.extend` correctly; understands `use()` pattern; can add a new fixture |
| Auth state management | 2 | Uses `storageState` for auth; understands why repeated login is an anti-pattern |
| API testing | 3 | Uses `APIRequestContext`; knows when to use API vs. UI; understands route interception |
| Test isolation | 3 | Tests don't share state; teardown cleans up data; tests pass in any order |
| Visual regression | 4 | Manages baselines correctly; tunes thresholds appropriately; understands OS specificity |
| Accessibility testing | 4 | Uses `toHaveNoViolations`; understands what axe-core catches and what it doesn't |
| AI tooling | 5 | Reviews AI output critically; documents changes made; captures reusable prompts |
| CI/CD | 6 | Can configure sharding, browser matrix, and artifact management; understands blob reports |

---

## Discussion Questions by Module

These questions are useful for 1:1 check-ins, team retros, or workshop discussions.

### Module 1 — Setup & First Test
- "What's the difference between `page.locator('text=Submit')` and `page.getByRole('button', { name: 'Submit' })`? When would you use each?"
- "Playwright auto-waits for elements to be actionable before interacting. What does 'actionable' mean? Can you give an example where auto-waiting saves you from a race condition?"
- "When should you use `test.skip`? What's the risk of overusing it?"

### Module 2 — Page Objects & Fixtures
- "A Page Object has 15 locators defined as methods. 3 of them are used in exactly one test. Should those 3 stay in the Page Object? Why or why not?"
- "What's the difference between a `"test"`-scoped fixture and a `"worker"`-scoped fixture? If you had a fixture that seeds a database, which scope would you use? Why?"
- "If a Page Object method throws an exception, where does that show up in the test output? Is it easy to debug? What would you do to make failures more readable?"

### Module 3 — API Testing
- "Your team has a suite of UI tests that sign in before every test, navigate to the data entry page, and fill in a form to create test data. The suite takes 45 minutes to run. What's the first thing you'd change?"
- "What's the difference between route interception and API testing? When would you use each?"
- "You intercept an API call in a test and return a mocked response. The real API later changes its response schema. Will your test catch the regression? Should it?"

### Module 4 — Visual Regression & Accessibility
- "A developer updates the button styles across the entire app — new border radius and font weight. Which tests will fail? How do you handle updating baselines for 20 tests at once?"
- "axe-core reports zero violations on your login page. Does that mean your login page is accessible? What does axe-core not check?"
- "Your visual regression tests fail consistently on CI but pass locally. What are the possible causes? How do you solve each one?"

### Module 5 — AI-Augmented Testing
- "You paste a Page Object into Claude and ask it to generate tests. It generates 12 tests that all pass on the first run. Are you confident in the coverage? What would you review first?"
- "What's the difference between using AI to generate *what to test* vs. *how to write the test*? Which is safer to delegate to AI?"
- "Your team agrees to use AI for test generation. How do you prevent 5 different engineers from using 5 different prompting styles that produce 5 different code styles?"

### Module 6 — CI/CD Integration
- "Your CI pipeline takes 22 minutes to run on main. You add sharding with 4 shards per browser. How long does it take now? What's the bottleneck you'll hit first as you add more shards?"
- "A test passes locally but fails consistently in CI. You check the trace and see the element wasn't visible. What's different about the CI environment that could cause this? List 3 causes."
- "A senior developer argues that running tests on every PR is too expensive (compute cost, time). How do you structure the CI to give fast feedback on PRs while still catching cross-browser regressions?"

---

## Customizing for Your Team's Tech Stack

### If your team uses a different demo app (internal app, staging environment)

- Modules 1–4 can be adapted to run against any application — replace the demo app URL with your staging environment URL via the `BASE_URL` environment variable.
- You'll need to replace the shared Page Objects in `typescript/pages/` with POMs for your application. Use Module 5's prompt templates to generate them from your app's HTML.
- Modules 5 and 6 are application-agnostic.

### If your team is Python-first

- The Python suite in `python/modules/` covers Modules 01–05. Use it as the primary suite and treat the TypeScript tests as reference implementations.
- Adapt `python/conftest.py` to add fixtures for your specific auth flow.
- Module 6 applies equally — the GitHub Actions workflow handles Python tests via `cd python && pytest`.

### If your team uses a component framework (React, Vue, Angular)

- Consider adding a Module 7 for component testing using Playwright's `@playwright/experimental-ct-react` (or equivalent). The patterns from Modules 1–4 transfer directly.
- Update the "Page Object vs. Component Model" section in `docs/DESIGN_DECISIONS.md` to reflect your team's architectural decision.

### If your team uses Jira or another test management tool

- Module 6 can be extended with a step that exports JUnit XML results to your test management tool. The CI already generates `test-results/junit.xml` — it's a matter of adding a step to upload it.

---

## Common Pitfalls and How to Address Them

### "My engineer's tests pass but catch no bugs"

**Symptom:** Tests are green, but real bugs have slipped through to production.

**Cause:** Tests that don't assert meaningful state. Common patterns: testing that a button is visible but not that clicking it does something, asserting on text that never changes, not testing error states.

**Fix:** During code review, ask "what would make this test fail?" for every assertion. If the answer is "nothing reasonable," the assertion needs to be improved. Module 3's discussion questions include a good prompt for surfacing this pattern.

---

### "My engineer copies the same `beforeEach` block into every test file"

**Symptom:** Five test files each have identical login logic in `beforeEach`.

**Cause:** Didn't internalize the fixture pattern from Module 2.

**Fix:** Return to Module 2. Do the refactoring exercise together: take two of those files, extract the shared setup into a fixture, and show how the test files become simpler. The key insight is that `test.extend` is composable — fixtures can depend on other fixtures.

---

### "My engineer uses `waitForTimeout` everywhere"

**Symptom:** Tests have `await page.waitForTimeout(2000)` before nearly every action.

**Cause:** Borrowed from Selenium/Cypress habits, or compensating for non-deterministic test behavior.

**Fix:** For each `waitForTimeout`, ask: "What are you waiting for?" Replace it with a specific condition:
- Waiting for navigation? → `await page.waitForURL(/dashboard/)`
- Waiting for an element to appear? → `await expect(locator).toBeVisible()`
- Waiting for an API call to complete? → `await page.waitForResponse('/api/tasks')`

Playwright's auto-waiting eliminates most of the need for explicit waits when locators are used correctly.

---

### "My engineer generates AI tests that they don't understand"

**Symptom:** Tests exist, they pass, but the engineer can't explain what they're testing or why a failure would be meaningful.

**Cause:** Using AI as a black box instead of as an accelerator.

**Fix:** For every AI-generated test they submit, ask them to walk you through it line by line in a check-in. If they can't explain an assertion, it needs to be reworked or removed. Establish a team norm: no AI-generated code without a code review comment explaining what was changed and why.

---

### "Visual regression tests are flaky in CI"

**Symptom:** Visual tests fail intermittently with small pixel differences that aren't real regressions.

**Cause:** Inconsistent rendering between CI runs — different font loading timing, anti-aliasing differences, dynamic content.

**Fix:**
1. Pin the runner OS (`ubuntu-22.04` not `ubuntu-latest`) in the visual regression workflow
2. Add `animations: 'disabled'` to the screenshot options to eliminate animation-state differences
3. Use `maxDiffPixelRatio` threshold (e.g., 0.01 for 1% tolerance) instead of zero-tolerance
4. Scope screenshots to stable elements rather than full-page when the page has dynamic content (timestamps, user-specific data)

---

## Metrics for Tracking SDET Growth

These metrics are useful for quarterly reviews and for gauging team-level progress on Playwright adoption.

### Individual SDET metrics

| Metric | How to measure | Target |
|--------|---------------|--------|
| Tests written per week | Count new tests in PRs | Increasing trend over 3 months |
| Flaky test rate | `(flaky test failures / total test failures) × 100` | < 5% |
| `waitForTimeout` usage | `grep -r "waitForTimeout" test/` | 0 |
| Fixture coverage | % of tests using fixtures instead of `beforeEach` | > 80% |
| AI review quality | Documented changes in AI-generated PRs | At least 1 documented change per AI PR |

### Team metrics

| Metric | How to measure | Target |
|--------|---------------|--------|
| CI pipeline duration | GitHub Actions median run time | < 10 min on PRs, < 20 min on main |
| Test coverage by module | Tests per module, tracked monthly | Even distribution, no module at 0 |
| Mean time to debug | Time from test failure to root cause | Decreasing trend over 3 months |
| Cross-browser parity | % of tests running on all 3 browsers | 100% by end of onboarding program |
| Accessibility violations | axe-core violations per sprint | Decreasing trend; 0 new violations per sprint |

### Leading indicators (early signals of growth)

- **Asks "what should I test?" instead of "how do I write this test?"** — The engineer is thinking about coverage strategy, not just implementation.
- **Reviews other engineers' locator choices in code review** — Internalizing the locator hierarchy enough to teach it.
- **Raises CI flakiness as a blocker** — Treats test reliability as a first-class concern.
- **Uses AI tools with documented reasoning** — Shows critical thinking, not delegation.

---

## Further Resources for Mentors

- [Playwright documentation](https://playwright.dev/docs/intro) — The official docs are exceptionally well-written. Module READMEs link to specific sections.
- [Playwright Best Practices](https://playwright.dev/docs/best-practices) — Useful for framing discussions about locator hierarchy and test isolation.
- [Testing Trophy by Kent C. Dodds](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications) — Good framing for discussing the balance between unit, integration, and E2E tests.
- [ISTQB Foundation Level Syllabus](https://www.istqb.org/certifications/certified-tester-foundation-level) — Relevant for SDETs building toward certification, and useful for grounding conversations about test design principles.
