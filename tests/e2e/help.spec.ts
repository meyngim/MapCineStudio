import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// V7: undo notices, one-time tips and the Help dialog.

async function lisbonTemplate(page: Page) {
    await page.goto('/studio');
    await page.getByRole('list', { name: 'Example maps' }).getByRole('button', { name: /Weekend city break/ }).click();
    await expect(page.getByRole('region', { name: 'Place list' }).getByRole('listitem')).toHaveCount(3);
}

test('removing a place offers Undo, and Undo brings it back', async ({ page }) => {
    await lisbonTemplate(page);
    const places = page.getByRole('region', { name: 'Place list' }).getByRole('listitem');
    await page.getByRole('button', { name: 'Remove Belém' }).click();
    await expect(places).toHaveCount(2);
    const toast = page.getByTestId('undo-toast');
    await expect(toast).toContainText('Removed place “Belém”');
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(places).toHaveCount(3);
    // Short wait: the notice also hides by itself after 7 s, which must not
    // be what makes this pass.
    await expect(toast).toHaveCount(0, { timeout: 1500 });
    // Redo removes it again (and says so); Undo from the top bar puts it back
    // and the notice goes, so it never claims something is gone that is not.
    const history = page.getByRole('group', { name: 'Edit history' });
    await history.getByRole('button', { name: 'Redo' }).click();
    await expect(places).toHaveCount(2);
    await expect(toast).toContainText('Removed place “Belém”');
    await history.getByRole('button', { name: 'Undo' }).click();
    await expect(places).toHaveCount(3);
    // Short wait: the notice also hides by itself after 7 s, which must not
    // be what makes this pass.
    await expect(toast).toHaveCount(0, { timeout: 1500 });
});

test('a tool tip shows once, and Help opens any tool', async ({ page }) => {
    await lisbonTemplate(page);
    await page.getByRole('button', { name: 'Music', exact: true }).first().click();
    const tip = page.getByTestId('one-time-tip');
    await expect(tip).toContainText('Music gets quieter');
    await tip.getByRole('button', { name: 'Got it' }).click();
    await expect(tip).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name: 'Music', exact: true }).first().click();
    await expect(page.locator('#studio-preview-tool-title')).toHaveText('Music');
    await expect(tip).toHaveCount(0);

    await page.getByRole('button', { name: 'Help' }).click();
    const help = page.getByRole('dialog', { name: 'Help' });
    await expect(help.getByRole('listitem')).toHaveCount(9);
    await help.getByRole('button', { name: 'Show me: Titles, logo and brand' }).click();
    await expect(help).toHaveCount(0);
    await expect(page.locator('#studio-preview-tool-title')).toHaveText('Titles and branding');
    await expect(tip).toContainText('title card');
});
