import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Email Studio inside Moodle: the real plugin code and the real studio, on a stand-in for Moodle. No Moodle is needed.
// Run: npx playwright test --config config/playwright.moodle-emails.config.ts
export default defineConfig({
  testDir: '../tests/moodle/emails-browser',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:8792', trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: 'npm run build:moodle-emails && node scripts/preview-moodle-emails.mjs --port 8792',
    cwd: fileURLToPath(new URL('..', import.meta.url)), url: 'http://127.0.0.1:8792/standin.php', reuseExistingServer: false, timeout: 240_000,
  },
});
