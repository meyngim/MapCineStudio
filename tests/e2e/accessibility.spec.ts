import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// V7: automated accessibility checks with axe-core, the engine behind
// Lighthouse's accessibility score. Each main state of the studio is scanned
// in light and dark appearance; serious and critical problems fail the test.
// This is not the Lighthouse score itself (that needs a human run) and
// cannot judge things like sensible reading order or helpful wording.

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'];

async function scan(page: Page, label: string, problems: string[]) {
    // Scan a settled page: no transition still running (a button that was
    // just enabled fades in) — slower when the machine is busy.
    // Looping animations (template previews) are left out.
    await page.waitForFunction(() => document.getAnimations().every((animation) =>
        animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity));
    await page.waitForTimeout(150);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    for (const violation of results.violations) {
        if (violation.impact !== 'serious' && violation.impact !== 'critical' && violation.id !== 'landmark-unique') continue;
        problems.push(`${label}: ${violation.id} (${violation.impact}) ${violation.nodes.slice(0, 3).map((node) => node.target.join(' ')).join(', ')}`);
    }
}

for (const scheme of ['light', 'dark'] as const) {
    test(`the studio has no serious accessibility problems (${scheme})`, async ({ page }) => {
        test.setTimeout(150_000);
        const problems: string[] = [];
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        await page.goto('/studio');
        await expect(page.getByTestId('start-screen')).toBeVisible();
        await scan(page, 'start screen', problems);

        await page.getByRole('button', { name: /Browse all \d+ templates/ }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await scan(page, 'template gallery', problems);
        await page.getByRole('dialog').locator('.mc-template-card').filter({ hasText: 'Weekend city break' }).click();
        await expect(page.getByTestId('make-it-yours')).toBeVisible();
        await scan(page, 'make it yours', problems);

        for (const tool of ['Scenes', 'Route', 'Highlight', 'Text', 'Titles', 'Music', 'Theme']) {
            await page.getByRole('button', { name: tool, exact: true }).first().click();
            await page.waitForTimeout(300);
            await scan(page, `${tool} tool`, problems);
        }
        await page.getByRole('button', { name: 'Export', exact: true }).click();
        await expect(page.getByRole('dialog', { name: 'Export video' })).toBeVisible();
        await expect(page.getByTestId('export-method')).not.toHaveAttribute('data-method', 'checking');
        await scan(page, 'export', problems);
        expect(problems).toEqual([]);
    });
}

test('the studio has no serious accessibility problems on a phone', async ({ page }) => {
    test.setTimeout(120_000);
    const problems: string[] = [];
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/studio');
    await expect(page.getByTestId('start-screen')).toBeVisible();
    await scan(page, 'phone start', problems);
    await page.getByRole('list', { name: 'Example maps' }).getByRole('button').first().click();
    await page.waitForTimeout(800);
    await scan(page, 'phone editor', problems);
    expect(problems).toEqual([]);
});
