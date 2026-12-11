import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// V2 acceptance: a user changes the angle of one scene by moving the map and
// pressing one button, and only that scene changes.

async function addPlaceByCoordinates(page: Page, coordinates: string, searchName: string) {
    const search = page.getByRole('searchbox', { name: searchName });
    await search.fill(coordinates);
    await page.getByRole('button', { name: 'Search places' }).click();
    await page.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

async function openScenesWithTwoPlaces(page: Page) {
    await page.goto('/studio');
    await addPlaceByCoordinates(page, '11.5564, 104.9282', 'Where to first?');
    await addPlaceByCoordinates(page, '35.6762, 139.6503', 'Search for a place');
    await expect(page.getByRole('region', { name: 'Place list' }).getByRole('listitem')).toHaveCount(2);
    await page.getByRole('navigation', { name: 'Story tools' }).getByRole('button', { name: 'Scenes' }).click();
    await expect(page.getByTestId('scenes-panel')).toBeVisible();
    await expect(page.getByTestId('scene-card')).toHaveCount(2);
}

const card = (page: Page, index: number) => page.getByTestId('scene-card').nth(index);

test('moving the map and pressing Update scene changes only that scene', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openScenesWithTwoPlaces(page);

    await page.getByTestId('scenes-panel').getByRole('button', { name: /^Scene 2:/ }).click();
    await expect(page.getByTestId('scenes-panel').getByRole('button', { name: /^Scene 2:/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page, 0)).toHaveAttribute('data-angle', '0');
    await expect(card(page, 1)).toHaveAttribute('data-angle', '0');
    // Let the fly to the scene finish before moving the map by hand.
    await page.waitForTimeout(1200);

    // Shift+Up tilts the focused map, as a keyboard user would. It counts as a
    // user move, so the Update scene prompt appears.
    // Each press eases the tilt for a moment; wait so presses do not cut each other short.
    await page.locator('.maplibregl-canvas').focus();
    for (let step = 0; step < 3; step++) {
        await page.keyboard.press('Shift+ArrowUp');
        await page.waitForTimeout(450);
    }
    const prompt = page.getByTestId('update-scene-prompt');
    await expect(prompt).toBeVisible();
    await prompt.getByRole('button', { name: 'Update scene' }).click();
    await expect(prompt).toHaveCount(0);

    // Software rendering under load can finish fewer tilt steps, so check that
    // the angle changed, not by exactly how much.
    const angle = Number(await card(page, 1).getAttribute('data-angle'));
    expect(angle).toBeGreaterThanOrEqual(10);
    await expect(card(page, 0)).toHaveAttribute('data-angle', '0');
    expect(errors, `page errors: ${errors.join(' | ')}`).toEqual([]);
});

test('Go back leaves the scene as it was, and the pad tilts the map', async ({ page }) => {
    await openScenesWithTwoPlaces(page);
    await page.getByTestId('scenes-panel').getByRole('button', { name: /^Scene 1:/ }).click();
    await page.waitForTimeout(1200);

    const pad = page.getByTestId('camera-pad');
    await pad.focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    const prompt = page.getByTestId('update-scene-prompt');
    await expect(prompt).toBeVisible();
    await prompt.getByRole('button', { name: 'Go back' }).click();
    await expect(prompt).toHaveCount(0);
    await expect(card(page, 0)).toHaveAttribute('data-angle', '0');
    // Wait for the fly back to the saved view to finish (slower when the
    // machine is busy, which is why the angle check below is a range).
    await page.waitForTimeout(2500);

    // The same move kept with the panel's Use this view button changes scene 1.
    await pad.focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(prompt).toBeVisible();
    await page.getByRole('button', { name: 'Use this view' }).click();
    await expect.poll(async () => Number(await card(page, 0).getAttribute('data-angle'))).toBeGreaterThanOrEqual(10);
    await expect(card(page, 1)).toHaveAttribute('data-angle', '0');
});

test('numeric camera fields stay in the Advanced drawer until it is opened', async ({ page }) => {
    await openScenesWithTwoPlaces(page);
    await expect(page.getByRole('slider', { name: 'Angle slider' })).toHaveCount(0);
    await page.getByText('Advanced camera settings').click();
    await expect(page.getByRole('slider', { name: 'Angle slider' })).toBeVisible();
});
