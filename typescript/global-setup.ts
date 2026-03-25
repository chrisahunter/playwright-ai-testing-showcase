import { FullConfig } from '@playwright/test';

/**
 * Global setup — runs once before all test suites.
 *
 * Use this to:
 * - Pre-authenticate and save storage state (see storageState in playwright.config.ts)
 * - Seed the database / reset fixtures
 * - Verify the app is healthy before tests begin
 */
async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0].use.baseURL ?? 'http://localhost:3000';

  // Health-check: confirm the demo app is up before tests run
  const response = await fetch(`${baseURL}/api/health`);
  if (!response.ok) {
    throw new Error(
      `Demo app health check failed: ${response.status} ${response.statusText}\n` +
        `Make sure the server is running at ${baseURL}`
    );
  }

  const health = (await response.json()) as { status: string };
  console.log(`\n[global-setup] Demo app is healthy: status=${health.status}`);

  // ─── Optional: Pre-authenticate admin user and save storage state ──────
  //
  // Uncomment to speed up authenticated tests by reusing login state:
  //
  // const { chromium } = await import('@playwright/test');
  // const browser = await chromium.launch();
  // const page = await browser.newPage();
  //
  // await page.goto(`${baseURL}/`);
  // await page.fill('[data-testid="username-input"]', 'admin');
  // await page.fill('[data-testid="password-input"]', 'admin123');
  // await page.click('[data-testid="login-button"]');
  // await page.waitForURL('**/dashboard');
  //
  // await page.context().storageState({ path: 'typescript/.auth/admin.json' });
  // await browser.close();
}

export default globalSetup;
