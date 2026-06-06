import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const FRONTEND_DIR = path.join(__dirname, '../final_webbansach-main');
const BACKEND_DIR = path.join(__dirname, '../backend_bookstore-main');
const DATABASE_URL = process.env.PLAYWRIGHT_DATABASE_URL ?? process.env.DATABASE_URL;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['html', { open: 'never' }], ['list']],
  timeout: 60_000,

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: { width: 1280, height: 720 },
    locale: 'vi-VN',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: [
    {
      command: 'npm run start:dev',
      cwd: BACKEND_DIR,
      env: {
        ...process.env,
        ...(DATABASE_URL ? { DATABASE_URL } : {}),
      },
      url: 'http://localhost:3001/api/categories',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run dev',
      cwd: FRONTEND_DIR,
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
