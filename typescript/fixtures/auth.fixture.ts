/**
 * auth.fixture.ts — Saved Authentication State
 *
 * Problem: Logging in before every test is slow and creates unnecessary load
 * on the auth endpoint. For a suite with 50 tests that all need authentication,
 * that's 50 login round-trips.
 *
 * Solution: Log in ONCE per worker process, save the browser storage state
 * (cookies + localStorage) to a JSON file, and reuse it across tests.
 *
 * Playwright calls this approach "global setup with storage state."
 *
 * Files written:
 *   .auth/user.json   — storage state for the "user" role
 *   .auth/admin.json  — storage state for the "admin" role
 *
 * Usage in playwright.config.ts:
 *
 *   projects: [
 *     {
 *       name: 'authenticated',
 *       use: { storageState: '.auth/user.json' },
 *       dependencies: ['setup'],   // run setup project first
 *     },
 *   ]
 *
 * Or, use the `authenticatedPage` / `adminAuthenticatedPage` fixtures defined
 * in test-fixtures.ts, which apply the storage state per-test.
 */

import { chromium, type FullConfig } from "@playwright/test";
import * as path from "path";
import * as fs from "fs";

/** Directory where auth state files are stored */
export const AUTH_DIR = path.join(process.cwd(), ".auth");

/** Path to the regular user storage state */
export const USER_AUTH_FILE = path.join(AUTH_DIR, "user.json");

/** Path to the admin user storage state */
export const ADMIN_AUTH_FILE = path.join(AUTH_DIR, "admin.json");

/** Base URL (resolved from env or default) */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

/**
 * Log in with the given credentials, wait for the dashboard to load,
 * and save the browser storage state to the target file path.
 *
 * This is called from the global setup project — NOT inside individual tests.
 */
async function saveAuthState(
  username: string,
  password: string,
  outputPath: string
): Promise<void> {
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();

  // Perform a real browser login so the server sets the auth_token cookie
  await page.goto("/");
  await page.getByTestId("username-input").fill(username);
  await page.getByTestId("password-input").fill(password);
  await page.getByTestId("login-button").click();

  // Wait for the dashboard — confirms the login succeeded and cookie is set
  await page.waitForURL(/\/dashboard/);

  // Persist cookies + localStorage to a JSON file
  await context.storageState({ path: outputPath });
  await browser.close();

  console.log(`[auth.fixture] Saved auth state for "${username}" → ${outputPath}`);
}

/**
 * Global setup function — called once before the entire test suite.
 *
 * Register this in playwright.config.ts:
 *   globalSetup: require.resolve('./fixtures/auth.fixture'),
 */
export default async function globalSetup(_config: FullConfig): Promise<void> {
  // Ensure the .auth directory exists
  if (!fs.existsSync(AUTH_DIR)) {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  }

  // Create auth state for both user roles in parallel
  await Promise.all([
    saveAuthState("user", "user123", USER_AUTH_FILE),
    saveAuthState("admin", "admin123", ADMIN_AUTH_FILE),
  ]);
}
