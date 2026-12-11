import { readFileSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { exportBrowser, makeAndDownload } from './support/export';

test.use(exportBrowser);

// V4 acceptance: a branded 3-scene video with a title, a lower-third
// caption, a logo, and music, made without opening an Advanced section.

// A 2×1 red PNG, as a stand-in logo.
const logoPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGAEAD/8B/0Nq7XQAAAAASUVORK5CYII=', 'base64');

async function addPlaceByCoordinates(page: Page, coordinates: string, searchName: string) {
    const search = page.getByRole('searchbox', { name: searchName });
    await search.fill(coordinates);
    await page.getByRole('button', { name: 'Search places' }).click();
    await page.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

const tool = (page: Page, name: string) => page.getByRole('navigation', { name: 'Story tools' }).getByRole('button', { name, exact: true });
const painted = (page: Page) => page.getByTestId('story-layer');
const sceneButton = (page: Page, number: number) => page.getByTestId('scene-strip').getByRole('button', { name: new RegExp(`^Scene ${number}:`) });

async function brandedProject(page: Page) {
    await page.goto('/studio');
    await addPlaceByCoordinates(page, '11.5564, 104.9282', 'Where to first?');
    await addPlaceByCoordinates(page, '13.3671, 103.8552', 'Search for a place');
    await addPlaceByCoordinates(page, '13.7563, 100.5018', 'Search for a place');

    // Title card and logo, from Titles.
    await tool(page, 'Titles').click();
    await page.getByRole('checkbox', { name: /Title card/ }).check();
    await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Three cities');
    await page.getByRole('radiogroup', { name: 'Title card text style' }).getByRole('radio', { name: 'Ribbon' }).click();
    await page.getByRole('button', { name: 'Add a logo' }).click();
    await page.getByLabel('Choose a logo picture').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: logoPng });
    await page.getByRole('button', { name: 'Bottom right' }).click();
    await expect(page.getByRole('button', { name: /^Logo position/ })).toBeVisible();

    // A lower-third caption on scene 2, from Text.
    await tool(page, 'Text').click();
    await page.getByRole('combobox', { name: 'Show text at' }).selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Add text' }).click();
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Temples at sunrise');
    await page.getByRole('radio', { name: 'Lower third' }).click();

    // Music, from Music.
    await tool(page, 'Music').click();
    await page.getByRole('radio', { name: /^Journey/ }).click();
    await expect(page.getByText('Press Play to hear it with the video.')).toBeVisible({ timeout: 15_000 });
}

test('a branded three-scene video needs no Advanced section', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await brandedProject(page);

    // Scene 1 starts the video: the title card and the logo are on screen.
    await sceneButton(page, 1).click();
    await expect(painted(page)).toHaveAttribute('data-painted', /\blogo\b.*\btitle\b/);
    // Scene 2: the caption shows and the title card is gone.
    await sceneButton(page, 2).click();
    await expect(painted(page)).toHaveAttribute('data-painted', /^(?!.*\btitle\b)\S+ logo$/);
    // The caption is on screen, not pinned to the map.
    await expect(page.locator('.maplibregl-marker').getByText('Temples at sunrise')).toHaveCount(0);

    await expect(page.locator('details.mc-advanced[open]')).toHaveCount(0);
    expect(errors, errors.join(' | ')).toEqual([]);

    // Everything is saved with the project and comes back after a reload.
    await page.waitForTimeout(1200);
    await page.reload();
    await tool(page, 'Titles').click();
    await expect(page.getByRole('checkbox', { name: /Title card/ })).toBeChecked();
    await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Three cities');
    await expect(page.getByRole('img', { name: 'Your logo' })).toBeVisible();
    await tool(page, 'Music').click();
    await expect(page.getByRole('radio', { name: /^Journey/ })).toHaveAttribute('aria-checked', 'true');
});

test('the title card is painted at the start of the video', async ({ page }) => {
    await brandedProject(page);
    await page.getByTestId('advanced-timeline-toggle').click();
    const playhead = page.getByRole('slider', { name: 'Playhead' });
    await playhead.focus();
    await page.keyboard.press('Home');
    await expect(painted(page)).toHaveAttribute('data-painted', /\btitle\b/);
    // Undo removes the music in one step, and the title card stays.
    await page.getByRole('group', { name: 'Edit history' }).getByRole('button', { name: 'Undo' }).click();
    await tool(page, 'Music').click();
    await expect(page.getByRole('radio', { name: 'No music' })).toHaveAttribute('aria-checked', 'true');
    await expect(painted(page)).toHaveAttribute('data-painted', /\btitle\b/);
});

test('the branded video exports with its music', async ({ page }) => {
    test.setTimeout(300_000);
    await brandedProject(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const file = await makeAndDownload(page);
    expect(statSync(file).size).toBeGreaterThan(20_000);
    // Music means the MP4 has an AAC sound track next to the H.264 video.
    const bytes = readFileSync(file).toString('latin1');
    expect(bytes).toContain('avc1');
    expect(bytes).toContain('mp4a');
});
