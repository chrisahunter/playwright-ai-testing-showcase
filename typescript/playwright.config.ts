import { defineConfig, devices } from '@playwright/test';
import path from 'path';

/**
 * Playwright configuration for the AI Testing Showcase.
 * @see https://playwright.dev/docs/test-configuration
 */

const isCI = !!process.env.CI;

export default defineConfig({
  // Root directory for tests
  testDir: './tests',

  // Output directory for test artifacts
  outputDir: path.join(__dirname, '../test-results'),

  // Timeout for each test (30 seconds)
  timeout: 30_000,

  // Timeout for each expect assertion (5 seconds)
  expect: {
    timeout: 5_000,
  },

  // Fail the build on CI if any test.only is accidentally left in source
  forbidOnly: isCI,

  // Retry on CI only
  retries: isCI ? 1 : 0,

  // Number of workers: 1 on CI to avoid resource contention, auto locally
  workers: isCI ? 1 : undefined,

  // Reporters
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(__dirname, '../playwright-report'), open: 'never' }],
    ['json', { outputFile: path.join(__dirname, '../test-results/results.json') }],
  ],

  // Global test settings applied to all projects
  use: {
    // Base URL for all tests
    baseURL: process.env.BASE_URL || 'http://localhost:3000',

    // Capture screenshot on failure
    screenshot: 'only-on-failure',

    // Record video on first retry
    video: 'on-first-retry',

    // Collect trace on first retry for debugging
    trace: 'on-first-retry',

    // Locale
    locale: 'en-US',

    // Timezone
    timezoneId: 'America/New_York',
  },

  // Global setup / teardown
  globalSetup: require.resolve('./global-setup'),
  globalTeardown: require.resolve('./global-teardown'),

  // Test projects (browsers + devices)
  projects: [
    // ── Desktop browsers ──────────────────────────────────────────────────
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
      },
    },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
      },
    },

    // ── Mobile viewports ──────────────────────────────────────────────────
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 5'],
      },
    },
    {
      name: 'mobile-safari',
      use: {
        ...devices['iPhone 13'],
      },
    },
  ],

  // Auto-start the demo app before running tests
  webServer: {
    command: 'node server.js',
    cwd: path.join(__dirname, '../demo-app'),
    url: 'http://localhost:3000/api/health',
    reuseExistingServer: !isCI,
    timeout: 15_000,
    env: {
      PORT: '3000',
      NODE_ENV: 'test',
    },
  },
});
