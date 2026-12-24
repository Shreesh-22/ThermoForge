import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e', timeout: 120_000, workers: 1, retries: 0, reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1600, height: 900 }, acceptDownloads: true, launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120_000 },
})
