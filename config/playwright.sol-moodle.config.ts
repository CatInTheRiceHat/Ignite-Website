import { defineConfig, devices } from '@playwright/test';

// The Ask Sol panel for Moodle, on the stand-in page in moodle/preview/sol. No server and no Moodle are needed.
export default defineConfig({
  testDir: '../tests/moodle/sol-browser',
  fullyParallel: true,
  use: { trace: 'retain-on-failure', reducedMotion: 'reduce' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 5'] } },
  ],
});
