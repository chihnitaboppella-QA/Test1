import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './src/features',  // Where Cucumber .feature files live
  fullyParallel: true,  // Run tests in parallel
  forbidOnly: !!process.env.CI,  // Prevent .only in CI
  retries: process.env.CI ? 2 : 0,  // Retry failures in CI
  workers: process.env.CI ? 4 : 1,  // Parallel workers
  reporter: [['html', { open: 'never' }]],  // HTML report for KT
  outputDir: './test-results',  // Centralized artifact storage for screenshots, videos, traces, and reports
  use: {
    baseURL: process.env.BASE_URL,  // From .env
    headless: process.env.HEADLESS === 'true',  // Visible for KT
    screenshot: 'only-on-failure',  // Capture screenshots only when tests fail
    video: 'retain-on-failure',  // Record videos only for failed tests
    trace: 'on-first-retry',  // Capture trace on first retry
    snapshotDir: './test-results/snapshots',  // Store visual regression snapshots in centralized artifacts directory
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Add Firefox/WebKit later for multi-browser
  ],
});