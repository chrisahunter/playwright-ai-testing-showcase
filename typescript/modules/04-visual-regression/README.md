# Module 4: Visual Regression Testing

Visual regression testing catches unintended UI changes by comparing screenshots against
approved baselines. When a developer updates a component, refactors CSS, or upgrades a
dependency, visual regression tests surface pixel-level differences that functional tests
miss entirely.

---

## How Visual Regression Testing Works

1. **Baseline creation** — On the first run (or after intentional changes), Playwright
   captures screenshots and stores them as the "golden" baseline in the repository.
2. **Comparison** — On subsequent runs, new screenshots are captured and compared to the
   baselines pixel-by-pixel.
3. **Diff report** — If differences exceed the configured threshold, the test fails and
   Playwright generates a side-by-side diff image.
4. **Baseline update** — When a UI change is *intentional*, you update the baseline by
   running `npx playwright test --update-snapshots`.

Playwright stores baselines in a `__snapshots__` directory next to each test file,
organized by browser. This directory must be committed to version control.

---

## Baseline Management

### Initial setup

Run tests once to create baselines:
```bash
npx playwright test 04-visual-regression --update-snapshots
```

Commit the generated `__snapshots__` directory:
```bash
git add typescript/modules/04-visual-regression/__snapshots__
git commit -m "feat(visual): add baseline screenshots for module 4"
```

### Updating baselines after intentional changes

After a deliberate UI update (new design system, rebranded colors, layout changes):
```bash
# Update all baselines
npx playwright test 04-visual-regression --update-snapshots

# Update baselines for a specific test file
npx playwright test visual-snapshots.spec.ts --update-snapshots

# Update baselines for a specific test by name
npx playwright test -g "login page full screenshot" --update-snapshots
```

### CI workflow considerations

In CI, you never want to auto-update baselines — that would defeat the purpose. The
recommended pattern is:
1. Store baselines in the repo (committed PNG files)
2. CI runs tests against committed baselines
3. On failure, upload diff images as artifacts for review
4. Developers review diffs locally, approve if intentional, then commit updated baselines

For large teams, consider a dedicated "visual snapshot" branch or S3-hosted baseline
store to avoid repository bloat from large PNG files.

---

## Threshold Tuning

The `maxDiffPixelRatio` option controls how much visual change is tolerated before a
test fails. Choosing the right threshold is a balance between catching real regressions
and ignoring noise from rendering differences across platforms.

| Scenario | Recommended threshold | Rationale |
|---|---|---|
| Critical brand elements (logo, hero) | `0.001` (0.1%) | Near-zero tolerance — any change is significant |
| Full-page screenshots | `0.02` (2%) | Allows minor anti-aliasing/font rendering differences |
| Components with dynamic content | `0.05` (5%) | After masking dynamic areas; still catches structural drift |
| Dark/light theme comparisons | `0.02` (2%) | Theme switching should be precise |
| Cross-platform baselines | `0.05` (5%) | OS-level font rendering varies across CI vs local machines |

**Pixel-count vs ratio:**
- `maxDiffPixels: 100` — fail if more than 100 pixels differ (useful for small, fixed-size components)
- `maxDiffPixelRatio: 0.01` — fail if more than 1% of pixels differ (better for responsive/full-page)

**Platform differences:** Chromium on Linux (typical CI) renders fonts differently than
macOS. Store browser-specific baselines (Playwright handles this automatically with its
snapshot naming convention) and generate CI baselines *on the same OS as CI* to avoid
false failures.

---

## Masking Dynamic Content

Dynamic content — timestamps, user IDs, real-time data, randomly generated avatars —
will cause visual tests to fail on every run even when the UI is correct. Use the `mask`
option to overlay dynamic regions with a solid rectangle before comparison.

```typescript
await expect(page).toHaveScreenshot('dashboard.png', {
  mask: [
    page.locator('[data-testid="task-created-date"]'),
    page.locator('[data-testid="user-avatar"]'),
    page.locator('[data-testid="notification-badge"]'),
  ],
  maxDiffPixelRatio: 0.02,
});
```

Masked regions appear as solid boxes in the screenshot — this is intentional and correct.

---

## When to Use Visual Regression Testing

**Use it for:**
- Design system components (buttons, forms, modals, navigation)
- Critical pages with stable layouts (login, dashboard, landing)
- Theme/dark mode verification
- Responsive breakpoint validation
- After dependency upgrades (CSS libraries, icon sets, fonts)
- Pre/post refactoring verification
- Detecting CSS specificity regressions

**Avoid it for:**
- Pages with genuinely dynamic content that is impossible to mask (live charts, video)
- Prototypes and early-stage development (excessive baseline churn)
- Testing logic — use functional assertions instead
- Replacing accessibility or interaction tests — visual tests are complementary

---

## Running the Tests in This Module

```bash
# Run all visual regression tests
npx playwright test typescript/modules/04-visual-regression/

# First-time setup: create baselines
npx playwright test typescript/modules/04-visual-regression/ --update-snapshots

# Run with headed browser to watch
npx playwright test typescript/modules/04-visual-regression/ --headed

# Run with Playwright UI mode
npx playwright test typescript/modules/04-visual-regression/ --ui

# Generate and open HTML report
npx playwright test typescript/modules/04-visual-regression/ && npx playwright show-report
```

---

## Files in This Module

| File | Description |
|---|---|
| `visual-snapshots.spec.ts` | Full-page, component, responsive, and theme screenshot comparisons |
| `accessibility.spec.ts` | axe-core accessibility audits and keyboard navigation tests |
| `__snapshots__/` | Auto-generated baseline screenshots (commit these to version control) |
