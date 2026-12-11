import { defineConfig } from '@playwright/test';

// Smoke tests run against a dev server that is already running (php artisan
// serve plus npm run dev). Set STUDIO_URL to point somewhere else.
export default defineConfig({
    testDir: 'tests/e2e',
    timeout: 60_000,
    expect: { timeout: 15_000 },
    retries: 0,
    reporter: [['list']],
    use: {
        baseURL: process.env.STUDIO_URL ?? 'http://127.0.0.1:8000',
        channel: 'chrome',
        headless: true,
        viewport: { width: 1440, height: 900 },
        launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    outputDir: 'storage/app/playwright-results',
    // The performance budget runs on its own after the other tests, so the
    // CPU is not shared with exports in other workers while it measures.
    // Run it alone with: npx playwright test performance --no-deps
    projects: [
        { name: 'studio', testIgnore: /performance\.spec\.ts/ },
        { name: 'performance', testMatch: /performance\.spec\.ts/, dependencies: ['studio'] },
    ],
});
