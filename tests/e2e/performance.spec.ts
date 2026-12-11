import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// V7 performance budget. Long tasks are measured with the browser's Long
// Tasks API while the heaviest template (Poipet Insider: 7 places, every
// track) plays; the plan's limit is 200 ms. Memory is measured after a long
// session of loading templates and playing them, with garbage collection
// forced through the DevTools protocol.

async function openPoipet(page: Page) {
    await page.goto('/studio');
    await page.getByRole('button', { name: 'Templates', exact: true }).first().click();
    await page.getByRole('button', { name: 'Use Poipet Insider' }).click();
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
    await page.waitForTimeout(1500);
}

test('playback has no long task above 200 ms', async ({ page }) => {
    test.setTimeout(90_000);
    // Every long task is recorded with its start time; only those that start
    // after Play count. Loading the page has its own long tasks (dev server,
    // emulated GPU), and on a busy machine they can run past the wait below.
    await page.addInitScript(() => {
        const store = window as unknown as { __longTasks: { start: number; duration: number }[] };
        store.__longTasks = [];
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) store.__longTasks.push({ start: entry.startTime, duration: Math.round(entry.duration) });
        }).observe({ type: 'longtask', buffered: true });
    });
    await openPoipet(page);
    const playedAt = await page.evaluate(() => performance.now());
    await page.getByRole('button', { name: 'Play timeline' }).click();
    await expect(page.getByRole('button', { name: 'Pause timeline' })).toBeVisible();
    await page.waitForTimeout(10_000);
    await page.getByRole('button', { name: 'Pause timeline' }).click();
    const tasks = await page.evaluate((since) => (window as unknown as { __longTasks: { start: number; duration: number }[] }).__longTasks
        .filter((task) => task.start >= since).map((task) => task.duration), playedAt);
    test.info().annotations.push({ type: 'long tasks during 10 s of playback', description: tasks.length ? `${tasks.length}, longest ${Math.max(...tasks)} ms` : 'none' });
    expect(Math.max(0, ...tasks)).toBeLessThanOrEqual(200);
});

test('memory stays flat over a long editing session', async ({ page }) => {
    test.setTimeout(150_000);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    async function heapMb() {
        await cdp.send('HeapProfiler.collectGarbage');
        const { usedSize } = await cdp.send('Runtime.getHeapUsage');
        return usedSize / 1_048_576;
    }
    await openPoipet(page);
    const start = await heapMb();
    const templateNames = ['Weekend city break', 'Breaking news: one place', 'Supply chain', 'Property location tour', 'History route'];
    for (let round = 0; round < 2; round++) {
        for (const name of templateNames) {
            await page.getByRole('button', { name: 'Templates', exact: true }).first().click();
            await page.getByRole('dialog').locator('.mc-template-card').filter({ hasText: name }).first().click();
            // The replace question shows where the user is looking, not at
            // the far end of the gallery.
            const confirm = page.getByRole('alertdialog', { name: 'Replace your current map?' });
            await expect(confirm).toBeInViewport();
            await confirm.getByRole('button', { name: 'Use template' }).click();
            await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
            await page.getByRole('button', { name: 'Play timeline' }).click();
            await page.waitForTimeout(1200);
            // Short templates may already have finished playing.
            const pause = page.getByRole('button', { name: 'Pause timeline' });
            if (await pause.isVisible()) await pause.click();
        }
    }
    await openPoipet(page);
    const end = await heapMb();
    test.info().annotations.push({ type: 'JS heap after GC', description: `start ${start.toFixed(1)} MB, after 10 template loads ${end.toFixed(1)} MB` });
    // Growth beyond this would mean projects, maps or audio are kept alive.
    expect(end - start).toBeLessThan(40);
});
