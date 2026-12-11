import { expect, test } from '@playwright/test';

// The core first-time path: open the studio, add two places by coordinates
// (no network lookup needed), play the animation, and open the export dialog.
// Run with the dev servers up: npm run test:e2e

async function addPlaceByCoordinates(page, coordinates: string) {
    const search = page.getByRole('searchbox', { name: 'Search for a place' });
    await search.fill(coordinates);
    await page.getByRole('button', { name: 'Search places' }).click();
    await page.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

test('a first-time user can add two places, play, and open export', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/studio');
    await expect(page.getByRole('heading', { name: 'Itinerary' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Export' })).toBeDisabled();

    await addPlaceByCoordinates(page, '11.5564, 104.9282');
    await addPlaceByCoordinates(page, '35.6762, 139.6503');

    const stops = page.getByRole('region', { name: 'Destinations' }).getByRole('listitem');
    await expect(stops).toHaveCount(2);

    const play = page.getByRole('button', { name: 'Play timeline' });
    await expect(play).toBeEnabled();
    await play.click();
    await expect(page.getByRole('button', { name: 'Pause timeline' })).toBeVisible();
    await page.getByRole('button', { name: 'Pause timeline' }).click();
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();

    await page.getByRole('button', { name: 'Export' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    expect(errors, `page errors: ${errors.join(' | ')}`).toEqual([]);
});

test('a project survives a reload through browser autosave', async ({ page }) => {
    await page.goto('/studio');
    await addPlaceByCoordinates(page, '48.8566, 2.3522');
    await expect(page.getByRole('region', { name: 'Destinations' }).getByRole('listitem')).toHaveCount(1);
    await expect(page.getByText('Saved in this browser')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('region', { name: 'Destinations' }).getByRole('listitem')).toHaveCount(1);
});
