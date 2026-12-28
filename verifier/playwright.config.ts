import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests', testMatch: '**/*.spec.ts', workers: 1, fullyParallel: false, timeout: 60000, reporter: [['list']], use: { baseURL: process.env.VERIFY_BASE_URL, headless: true, viewport: { width: 1360, height: 900 } } });
