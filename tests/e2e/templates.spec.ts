import { statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// V5 acceptance: pick a template, replace 3 places, export. The plan's target
// is under 2 minutes for a person; this checks the flow works end to end and
// records how long the scripted run takes.

async function replace(page: Page, number: number, coordinates: string) {
    const panel = page.getByTestId('make-it-yours');
    const toggle = panel.getByRole('button', { name: new RegExp(`^Replace place ${number},`) });
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    const search = panel.getByRole('searchbox');
    await search.fill(coordinates);
    await panel.getByRole('button', { name: 'Search places' }).click();
    await panel.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

test('the gallery filters by category and shows previews', async ({ page }) => {
    await page.goto('/studio');
    await page.getByRole('button', { name: /^Browse all \d+ templates/ }).click();
    const dialog = page.getByRole('dialog');
    const cards = dialog.getByRole('tabpanel').locator('.mc-template-card');
    expect(await cards.count()).toBeGreaterThanOrEqual(14);
    await dialog.getByRole('tab', { name: /^Real estate/ }).click();
    await expect(cards.first()).toHaveAccessibleName(/Real estate/);
    for (const name of await cards.evaluateAll((items) => items.map((item) => item.getAttribute('aria-label')))) expect(name).toMatch(/Real estate/);
    await expect(cards.first().locator('svg.mc-template-preview')).toBeVisible();
});

test('pick a template, replace three places, and export', async ({ page }) => {
    test.setTimeout(150_000);
    const started = Date.now();
    await page.goto('/studio');
    await page.getByRole('list', { name: 'Example maps' }).getByRole('button', { name: /Weekend city break/ }).click();
    const panel = page.getByTestId('make-it-yours');
    await expect(panel).toBeVisible();

    await replace(page, 1, '11.5564, 104.9282');
    await replace(page, 2, '13.3671, 103.8552');
    await replace(page, 3, '13.7563, 100.5018');
    await expect(panel.locator('[data-done="true"]')).toHaveCount(3);
    await panel.getByRole('button', { name: 'Done' }).click();
    await expect(panel).toBeHidden();

    // The template's look came with it: three scenes, captions and a title card.
    await expect(page.getByTestId('scene-strip').locator('[data-scene-card]')).toHaveCount(3);
    await expect(page.getByTestId('scene-strip').locator('.mc-strip-chip').first()).toBeVisible();
    await page.getByTestId('scene-strip').getByRole('button', { name: /^Scene 1:/ }).click();
    await expect(page.getByTestId('story-layer')).toHaveAttribute('data-painted', /\btitle\b/);

    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const download = page.waitForEvent('download', { timeout: 100_000 });
    await page.getByRole('dialog').getByRole('button', { name: /^Download/ }).click();
    expect(statSync(await (await download).path()).size).toBeGreaterThan(20_000);
    test.info().annotations.push({ type: 'scripted run', description: `${Math.round((Date.now() - started) / 1000)} s including a real-time export` });
});
