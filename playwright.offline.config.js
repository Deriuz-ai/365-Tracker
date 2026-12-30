import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';
export default defineConfig({
  ...base,
  testDir: './offline',
  use: { ...base.use, baseURL: 'http://127.0.0.1:4189' },
  webServer: {
    command: 'npm run preview -- --port 4189 --strictPort',
    url: 'http://127.0.0.1:4189',
    reuseExistingServer: false,
    timeout: 60000
  }
});
