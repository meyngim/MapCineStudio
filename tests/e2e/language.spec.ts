import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// V7: the studio chrome in Khmer. The choice belongs to this browser, stays
// after a reload, loads a Khmer font, and English comes back unchanged.
test('the editor can switch to Khmer and back', async ({ page }) => {
    await page.goto('/studio');
    await page.getByRole('list', { name: 'Example maps' }).getByRole('button').first().click();
    const rail = page.getByRole('navigation', { name: 'Story tools' });
    await expect(rail.getByRole('button', { name: 'Music', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('menuitemradio', { name: /ខ្មែរ \(Khmer\)/ }).click();
    await expect(rail.getByRole('button', { name: 'តន្ត្រី', exact: true })).toBeVisible();
    await expect(page.locator('.mc-studio')).toHaveAttribute('lang', 'km');
    await expect(page.getByRole('menu')).toContainText('ភាសាកម្មវិធី');
    await page.keyboard.press('Escape');

    await page.reload();
    await expect(rail.getByRole('button', { name: 'តន្ត្រី', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /នាំចេញ/ })).toBeVisible();
    await expect.poll(() => page.evaluate(async () => {
        await document.fonts.ready;
        return document.fonts.check('16px "Kantumruy Pro"', 'ក');
    })).toBe(true);

    // Khmer chrome keeps the accessibility checks clean (visible words are
    // part of each button's name, contrast holds with the Khmer font).
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(scan.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical').map((violation) => violation.id)).toEqual([]);

    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('menuitemradio', { name: 'English', exact: true }).first().click();
    await expect(rail.getByRole('button', { name: 'Music', exact: true })).toBeVisible();
    await expect(page.locator('.mc-studio')).toHaveAttribute('lang', 'en');
});
