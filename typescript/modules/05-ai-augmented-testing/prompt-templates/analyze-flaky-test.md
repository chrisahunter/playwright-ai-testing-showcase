# Prompt Template: Analyze and Fix a Flaky Test

Flaky tests — tests that sometimes pass and sometimes fail without any code change —
are the top cause of CI/CD pipeline distrust. Use this template to get AI help
diagnosing the root cause and applying a targeted fix.

---

## Template

```
You are a Senior SDET specializing in test reliability engineering and Playwright.

I have a flaky Playwright test that fails intermittently. I need you to:
1. Identify the most likely root causes, ranked by probability
2. Explain WHY each cause would produce the observed failure
3. Provide specific code changes to fix each cause
4. Suggest how to verify the fix is working

ENVIRONMENT:
- Playwright version: [version]
- Browser: [chromium / firefox / webkit]
- CI environment: [GitHub Actions / Jenkins / etc.]
- OS: [Ubuntu 22.04 / macOS / etc.]
- Node version: [version]
- Failure rate: [e.g., "fails 3 out of 10 CI runs, always passes locally"]

FAILURE PATTERN:
[Describe when it fails — on first run? After other tests? Only in CI? Only on retry?]

ERROR MESSAGE(S):
[Paste the exact error messages from failing runs — include stack traces]

TEST CODE:
[Paste the full test function and any relevant setup/teardown]

APPLICATION CONTEXT:
[Describe what the application does at this point — network calls? animations? WebSockets?]
```

---

## Example Usage

**Input to Claude:**

```
[...full template above...]

ENVIRONMENT:
- Playwright version: 1.44.0
- Browser: chromium
- CI environment: GitHub Actions (ubuntu-22.04)
- Node version: 20.11.0
- Failure rate: fails 3 out of 10 CI runs, always passes locally on macOS

FAILURE PATTERN:
Fails on the first run of the test suite in CI. When I re-run just this test
in isolation after the failure, it passes. This suggests the previous test
is leaving state behind.

ERROR MESSAGE(S):
  TimeoutError: page.waitForSelector: Timeout 10000ms exceeded.
  =========================== logs ===========================
  waiting for locator('[data-testid="task-card"]')
  ============================================================

    at DashboardPage.waitForTaskList (typescript/pages/dashboard-page.ts:45:5)
    at Object.<anonymous> (typescript/modules/03-api-testing/api-crud.spec.ts:67:5)

FLAKY TEST CODE:
  test('filters tasks by status: active', async ({ page }) => {
    await loginAsUser(page);
    await page.getByTestId('status-filter').selectOption('active');
    const tasks = await page.getByTestId('task-card').all();
    for (const task of tasks) {
      await expect(task.getByTestId('task-status-badge')).toHaveText('active');
    }
  });

APPLICATION CONTEXT:
The dashboard loads tasks via an async API call (/api/tasks). After login,
there is a skeleton loader shown while tasks load. The filter dropdown is
visible before tasks finish loading.
```

**Expected Claude Response:**

```
ROOT CAUSE ANALYSIS (ranked by probability):

1. RACE CONDITION — HIGH PROBABILITY (85%)
   The status filter is selected before the initial task list finishes loading.
   The skeleton loader is visible but the filter triggers a second API call before
   the first one resolves. The second API response may arrive before the first,
   causing the task list to render with unfiltered data.
   
   Fix:
   // Wait for the initial task load to complete before interacting with filters
   test('filters tasks by status: active', async ({ page }) => {
     await loginAsUser(page);
     
     // ADDED: Wait for skeleton to disappear before interacting with filter
     await expect(page.getByTestId('task-skeleton')).not.toBeVisible({ timeout: 10000 });
     // Alternatively, wait for task cards to appear
     await page.getByTestId('task-card').first().waitFor({ state: 'visible' });
     
     await page.getByTestId('status-filter').selectOption('active');
     
     // Wait for the filter API call to complete
     await page.waitForResponse('**/api/tasks?status=active');
     
     const tasks = await page.getByTestId('task-card').all();
     for (const task of tasks) {
       await expect(task.getByTestId('task-status-badge')).toHaveText('active');
     }
   });

2. STATE LEAKAGE FROM PREVIOUS TEST — MEDIUM PROBABILITY (60%)
   If the previous test created tasks and didn't clean up, the filter sees
   unexpected data. The test passes locally because you run it in isolation.

   Fix: Add explicit state setup:
   test.beforeEach(async ({ request }) => {
     // Delete all tasks via API, then create known test data
     await request.delete('/api/tasks');
     await request.post('/api/tasks', { data: { title: 'Active task', status: 'active' } });
   });

3. CI FONT RENDERING DIFFERENCE — LOW PROBABILITY (15%)
   Not applicable here since this is a functional test, not visual.

VERIFICATION:
Run the test 20 times to confirm the fix:
  npx playwright test --repeat-each=20 filter-tasks.spec.ts
A successful fix should yield 20/20 passes in CI.
```

---

## Common Flakiness Patterns and Their Fixes

| Pattern | Symptom | Fix |
|---|---|---|
| Race condition on load | Timeout after navigation | Wait for API response or skeleton to disappear |
| Animation interference | Element not interactable | `await expect(el).toBeVisible()` before click |
| Test order dependency | Fails when run with other tests, passes alone | Use `beforeEach` to set up fresh state |
| Selector ambiguity | Wrong element clicked | Use `.nth()` or `.filter()` to be specific |
| Network timing | API response not yet applied to DOM | `await page.waitForResponse()` before asserting |
| Date/time sensitivity | Passes in morning, fails at midnight | Mock system time with `page.clock.setFixedTime()` |
| CI vs local resources | Slower in CI | Increase `timeout` for known-slow CI environments |
| Parallel test interference | Shared test data modified by another worker | Use unique test data per worker (e.g., worker-indexed) |

---

## Tips for Better Diagnosis

1. **Capture a trace on failure** — Add `--trace=on-first-retry` and share the trace ZIP
   with Claude: "Here is the Playwright trace from the failing run. What happened?"

2. **Enable verbose logging** — `DEBUG=pw:api` captures every Playwright API call with timing

3. **Run with retries and log them** — Set `retries: 3` in config and check if test passes
   on retry 1 vs retry 2 (earlier retry = faster race condition)

4. **Compare CI vs local screenshots** — Use `page.screenshot()` at the point of failure
   in both environments. Visual differences reveal environment issues.
