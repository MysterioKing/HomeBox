import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

// Можно передать PLAYWRIGHT_BROWSER_PATH, иначе используется установленный Edge или Chromium Playwright.
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export default defineConfig({
  testDir: './tests', timeout: 60000, workers: 1, retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/result.json' }]],
  use: { baseURL: 'http://127.0.0.1:5174', viewport: { width: 1440, height: 1024 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_BROWSER_PATH || (existsSync(edge) ? edge : undefined) },
    screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: [
    { command: 'node tests/api-server.mjs', url: 'http://127.0.0.1:38427/api/v1/health', reuseExistingServer: false, timeout: 30000 },
    { command: 'npm run dev -- --port 5174', url: 'http://127.0.0.1:5174', reuseExistingServer: false, timeout: 30000, env: { API_TARGET: 'http://127.0.0.1:38427' } },
  ],
});
