import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:5179',
    launchOptions: { executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined) }
  },
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5179', reuseExistingServer: true, timeout: 60000 }
});
