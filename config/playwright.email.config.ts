import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Browser checks for Email Studio. Run: npx playwright test --config config/playwright.email.config.ts
export default defineConfig({
  testDir: '../tests/email/browser',
  use: { baseURL: 'http://127.0.0.1:5188', trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: { command: 'npx vite --host 127.0.0.1 --port 5188 --strictPort', cwd: fileURLToPath(new URL('..', import.meta.url)), url: 'http://127.0.0.1:5188', reuseExistingServer: false, timeout: 180_000 },
});
