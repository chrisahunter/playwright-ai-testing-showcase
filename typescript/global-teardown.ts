import { FullConfig } from '@playwright/test';

/**
 * Global teardown — runs once after all test suites complete.
 *
 * Use this to:
 * - Clean up any persistent test data
 * - Generate custom summary reports
 * - Notify external systems of test completion
 */
async function globalTeardown(_config: FullConfig): Promise<void> {
  console.log('\n[global-teardown] All tests complete. Cleaning up...');

  // ─── Optional: Reset demo app state via API ─────────────────────────────
  //
  // const baseURL = _config.projects[0].use.baseURL ?? 'http://localhost:3000';
  // await fetch(`${baseURL}/api/reset`, { method: 'POST' });

  // ─── Optional: Archive test artifacts ───────────────────────────────────
  //
  // import fs from 'fs';
  // const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  // fs.renameSync('test-results', `test-results-${timestamp}`);

  console.log('[global-teardown] Done.');
}

export default globalTeardown;
