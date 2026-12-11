import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The core first-time path: open the studio, add two places by coordinates
// (no network lookup needed), play the animation, and open the export dialog.
// Run with the dev servers up: npm run test:e2e

// The first stop is added from the start screen; later stops from the sidebar.
async function addPlaceByCoordinates(page: Page, coordinates: string, searchName: string) {
    const search = page.getByRole('searchbox', { name: searchName });
    await search.fill(coordinates);
    await page.getByRole('button', { name: 'Search places' }).click();
    await page.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

const stopsList = (page: Page) => page.getByRole('region', { name: 'Destinations' }).getByRole('listitem');

test('a first-time user sees the start screen, adds two places, plays, and opens export', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/studio');
    await expect(page.getByTestId('start-screen')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Where to first?' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Example maps' }).getByRole('button')).not.toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Export' })).toBeDisabled();

    await addPlaceByCoordinates(page, '11.5564, 104.9282', 'Where to first?');
    await expect(page.getByTestId('start-screen')).toHaveCount(0);
    await addPlaceByCoordinates(page, '35.6762, 139.6503', 'Search for a place');
    await expect(stopsList(page)).toHaveCount(2);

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

test('an example map from the start screen loads as an editable project', async ({ page }) => {
    await page.goto('/studio');
    const first = page.getByRole('list', { name: 'Example maps' }).getByRole('button').first();
    await first.click();
    await expect(page.getByTestId('start-screen')).toHaveCount(0);
    expect(await stopsList(page).count()).toBeGreaterThanOrEqual(1);
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
});

test('a project survives a reload and the start screen stays away', async ({ page }) => {
    await page.goto('/studio');
    await addPlaceByCoordinates(page, '48.8566, 2.3522', 'Where to first?');
    await expect(stopsList(page)).toHaveCount(1);
    await expect(page.getByText('Saved in this browser')).toBeVisible();

    await page.reload();
    await expect(stopsList(page)).toHaveCount(1);
    await expect(page.getByTestId('start-screen')).toHaveCount(0);
});

test('the getting-started strip tracks progress and can be hidden for good', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.getByTestId('guide-strip')).toHaveCount(0); // the start screen is up

    await addPlaceByCoordinates(page, '11.5564, 104.9282', 'Where to first?');
    const guide = page.getByTestId('guide-strip');
    await expect(guide).toBeVisible();
    await expect(guide.getByRole('button', { name: /Step 1: Add places$/ })).toBeVisible();

    await addPlaceByCoordinates(page, '35.6762, 139.6503', 'Search for a place');
    await expect(guide.getByRole('button', { name: 'Step 1: Add places, done' })).toBeVisible();

    await guide.getByRole('button', { name: /Step 2: Pick a look/ }).click();
    await expect(guide.getByRole('button', { name: 'Step 2: Pick a look, done' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Map appearance' })).toBeVisible();

    await guide.getByRole('button', { name: 'Hide getting started steps' }).click();
    await expect(guide).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('guide-strip')).toHaveCount(0);
});

test('keyboard shortcuts play, scrub, and open the cheat sheet, but never while typing', async ({ page }) => {
    await page.goto('/studio');
    await addPlaceByCoordinates(page, '11.5564, 104.9282', 'Where to first?');
    await addPlaceByCoordinates(page, '35.6762, 139.6503', 'Search for a place');
    await expect(stopsList(page)).toHaveCount(2);

    // Typing a space in the search box must type a space, not start playback.
    // (If the shortcut swallowed the key, the value would be "ab".)
    const search = page.getByRole('searchbox', { name: 'Search for a place' });
    await search.click();
    await page.keyboard.type('a b');
    await expect(search).toHaveValue('a b');
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();
    await search.fill('');

    // With focus on the page body, Space plays and pauses.
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Pause timeline' })).toBeVisible();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();

    // Home and the arrow keys move the playhead.
    await page.keyboard.press('Home');
    const clock = page.getByText(/\d+:\d\d \/ \d+:\d\d/);
    await expect(clock).toContainText('0:00 /');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(clock).not.toContainText('0:00 /');

    // Delete with no explicit selection removes nothing.
    await page.keyboard.press('Delete');
    await expect(stopsList(page)).toHaveCount(2);

    // ? opens the cheat sheet and Escape closes it.
    await page.keyboard.press('Shift+Slash');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
});
