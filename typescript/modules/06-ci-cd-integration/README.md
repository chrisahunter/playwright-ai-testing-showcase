# Module 6: CI/CD Integration

Running Playwright tests in CI/CD is where automated testing delivers its full value.
Tests that only run locally are safety theater — bugs reach production before anyone
sees them. This module covers the complete setup for a production-grade Playwright
CI pipeline using GitHub Actions.

---

## GitHub Actions Setup

Playwright requires three things from a CI environment:
1. Node.js installed and dependencies resolved
2. Browser binaries installed (Playwright's own managed browsers, not system browsers)
3. The application under test running and accessible

The `playwright.yml` workflow in this module handles all three.

### Key `playwright.config.ts` settings for CI

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  // In CI, never run interactive UI — always headless
  use: {
    headless: true,
    // Capture artifacts on failure for debugging
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'on-first-retry',
  },

  // Let GitHub Actions matrix control concurrency
  workers: process.env.CI ? 4 : undefined,

  // Retry flaky tests once in CI (but not locally — don't hide problems)
  retries: process.env.CI ? 1 : 0,

  // Start the demo app automatically — no need to run it separately
  webServer: {
    command: 'npm run start:demo-app',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

### Why `webServer` instead of a separate step?

The `webServer` configuration tells Playwright to start the app before tests run and
stop it when tests finish. Benefits:
- Playwright waits for the URL to be ready before starting tests (no timing guesses)
- App startup failures fail the test run immediately with a clear message
- No orphaned server processes left running after the job finishes
- Works identically locally and in CI

---

## Parallel Test Sharding

Playwright's built-in sharding splits the test suite across multiple CI workers without
any test framework changes. Worker N only runs its assigned subset:

```yaml
strategy:
  matrix:
    shard: [1, 2, 3]

steps:
  - run: npx playwright test --shard=${{ matrix.shard }}/3
```

### How sharding works

Playwright distributes spec files across shards deterministically by sorting them
alphabetically and assigning in round-robin order. With 3 shards:
- Shard 1/3: spec files 1, 4, 7, 10 ...
- Shard 2/3: spec files 2, 5, 8, 11 ...
- Shard 3/3: spec files 3, 6, 9, 12 ...

### Merging shard reports

Each shard produces a separate report. Merge them into a single HTML report:

```bash
# Each shard uploads its blob report as an artifact
npx playwright test --shard=1/3 --reporter=blob

# In a merge job, download all blob reports and merge
npx playwright merge-reports --reporter=html ./all-blob-reports/
```

See `playwright.yml` for the complete merge-reports pattern with GitHub Actions artifacts.

### Right-sizing your shard count

| Suite size | Recommended shards | Expected CI time |
|---|---|---|
| < 50 tests | 1 (no sharding) | < 5 minutes |
| 50–200 tests | 2–3 shards | 5–10 minutes |
| 200–500 tests | 3–5 shards | 10–15 minutes |
| 500+ tests | 5–10 shards | 10–20 minutes |

The goal is CI feedback under 15 minutes. Beyond that, engineers stop waiting and
context-switch, reducing the value of fast feedback.

---

## Cross-Browser Matrix

Playwright supports three browser engines: Chromium, Firefox, and WebKit (Safari).
The GitHub Actions matrix runs all three in parallel:

```yaml
strategy:
  matrix:
    browser: [chromium, firefox, webkit]
    
steps:
  - run: npx playwright test --project=${{ matrix.browser }}
```

### When to run all three browsers

Run the full matrix on:
- Pushes to `main` / `release` branches
- Nightly scheduled runs

Run only Chromium on:
- Pull request feature branches (faster feedback loop)
- Developer-triggered test runs

### WebKit on Linux considerations

WebKit tests in GitHub Actions (Linux) require additional dependencies:
```bash
npx playwright install --with-deps webkit
```

This installs GTK and other system libraries needed to run WebKit on Linux headlessly.

---

## Artifact Management

Test artifacts — screenshots, videos, traces — are the most valuable debugging tools
when tests fail in CI. Without them, you're debugging from a log file with no visual
context.

### What to capture

| Artifact | When | Retention |
|---|---|---|
| Screenshots | On failure | 30 days |
| Videos | On failure (retain-on-failure) | 7 days |
| Traces | On first retry | 14 days |
| HTML report | Always | 14 days |
| Blob reports (for merge) | Always (per shard) | 1 day |

### Accessing traces

Playwright traces are interactive HTML files that replay every test step:

```bash
# Download the trace artifact from GitHub Actions, then:
npx playwright show-trace trace.zip
```

The trace shows: timeline, network calls, DOM snapshots before/after each action,
console logs, and test steps with their durations.

---

## Retry Strategies

### When retries help (and when they don't)

**Good use of retries:** A single retry catches transient infrastructure failures
(flaky CI network, Docker image startup race) without masking real test failures.

**Misuse of retries:** Setting `retries: 3` to hide flaky tests is technical debt.
A test that fails 1 in 3 runs is broken and needs to be fixed, not retried away.

```typescript
// playwright.config.ts — recommended retry configuration
export default defineConfig({
  retries: process.env.CI ? 1 : 0,
  // retries: 1 in CI catches transient infrastructure failures
  // retries: 0 locally ensures you see failures immediately during development
});
```

### Per-test retry override

For known-flaky tests that are in the process of being fixed:
```typescript
test('payment processing webhook', { retries: 2 }, async ({ page }) => {
  // This test hits a real webhook endpoint that has occasional latency
  // Bug tracked: https://github.com/org/repo/issues/123
  // TODO: Remove extra retries once webhook timeout is fixed
});
```

---

## Flaky Test Detection and Reporting

### GitHub Actions flakiness detection

GitHub Actions natively tracks test flakiness when using the JUnit XML reporter:

```yaml
- name: Run tests
  run: npx playwright test --reporter=junit,html
  
- name: Upload test results
  uses: actions/upload-artifact@v4
  with:
    name: test-results
    path: test-results/
```

GitHub's "Checks" tab shows flaky tests (pass after retry) distinctly from
stable passes and failures.

### Custom flaky test tracking

For teams that need more granular tracking:

```typescript
// playwright.config.ts — add a custom reporter
export default defineConfig({
  reporter: [
    ['html'],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    // Custom reporter that tracks retry patterns
    ['./utils/flaky-test-reporter.ts'],
  ],
});
```

### The flaky test process

1. **Detect:** Tests that pass on retry are flagged in the CI report
2. **Track:** Create a tracking issue with the test name, failure rate, and error pattern
3. **Isolate:** Run the test with `--repeat-each=20` to reproduce consistently
4. **Fix:** Apply targeted fixes (see Module 5 `analyze-flaky-test.md` template)
5. **Verify:** Run `--repeat-each=50` to confirm stability before closing the issue

---

## Branch-Specific Test Configurations

Different branches warrant different test strategies:

```typescript
// playwright.config.ts
const isCI = !!process.env.CI;
const branch = process.env.GITHUB_REF_NAME || 'local';
const isMainBranch = branch === 'main' || branch === 'release';

export default defineConfig({
  // Full cross-browser suite on main; Chromium-only on feature branches
  projects: isMainBranch
    ? [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
      ]
    : [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  // More retries on main (where stability matters most)
  retries: isCI ? (isMainBranch ? 2 : 1) : 0,
});
```

---

## PR Checks and Required Status Checks

### Setting up required status checks

In GitHub: Settings → Branches → Branch protection rules → "Require status checks to pass"

Recommended required checks for `main`:
- `playwright-tests / chromium` (or all browsers on main)
- `playwright-tests / merge-reports` (the combined report job)

### PR comment with test results

The `playwright.yml` workflow posts a PR comment with:
- Pass/fail counts
- Links to the HTML report artifact
- List of failed test names

This keeps test feedback visible in the PR review flow without requiring reviewers
to dig into the Actions logs.

---

## Files in This Module

| File | Description |
|---|---|
| `README.md` | This file — CI/CD integration guide |
| `../../.github/workflows/playwright.yml` | Main CI workflow with sharding and cross-browser matrix |
| `../../.github/workflows/visual-regression.yml` | PR-only visual regression workflow |
