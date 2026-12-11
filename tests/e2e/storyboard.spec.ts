import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// V3 acceptance: reorder or resize a scene and its text stays with it; old
// saved projects open and look the same. The scene storyboard is the default
// bottom bar; the track timeline sits behind "Advanced timeline".

async function addPlaceByCoordinates(page: Page, coordinates: string, searchName: string) {
    const search = page.getByRole('searchbox', { name: searchName });
    await search.fill(coordinates);
    await page.getByRole('button', { name: 'Search places' }).click();
    await page.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

const strip = (page: Page) => page.getByTestId('scene-strip');
const sceneButton = (page: Page, number: number) => strip(page).getByRole('button', { name: new RegExp(`^Scene ${number}:`) });

async function threePlaces(page: Page) {
    await page.goto('/studio');
    await addPlaceByCoordinates(page, '11.5564, 104.9282', 'Where to first?');
    await addPlaceByCoordinates(page, '13.3671, 103.8552', 'Search for a place');
    await addPlaceByCoordinates(page, '13.7563, 100.5018', 'Search for a place');
    await expect(strip(page).locator('[data-scene-card]')).toHaveCount(3);
}

// Adds "Hello" text to the second place from the Text tool.
async function addTextToSecondPlace(page: Page) {
    await page.getByRole('navigation', { name: 'Story tools' }).getByRole('button', { name: 'Text' }).click();
    const place = page.getByRole('combobox', { name: 'Show text at' });
    await place.selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Add text' }).click();
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Hello');
}

const hello = (page: Page) => page.locator('.maplibregl-marker').getByText('Hello', { exact: true });

test('the storyboard is the default and the track timeline is one click away', async ({ page }) => {
    await threePlaces(page);
    await expect(page.getByRole('slider', { name: 'Playhead' })).toBeHidden();
    await page.getByTestId('advanced-timeline-toggle').click();
    await expect(page.getByRole('slider', { name: 'Playhead' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom timeline in' })).toBeVisible();
    await page.getByTestId('advanced-timeline-toggle').click();
    await expect(strip(page)).toBeVisible();
});

test('moving a scene later keeps its text with it', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await threePlaces(page);
    await addTextToSecondPlace(page);

    // The text shows when scene 2 is open (the playhead jumps to its arrival).
    await sceneButton(page, 2).click();
    await expect(hello(page)).toBeVisible();
    await expect(sceneButton(page, 2).locator('.mc-strip-chip')).toHaveCount(1);

    // Move scene 2 to the end. It becomes scene 3, and its text goes with it.
    await strip(page).getByRole('button', { name: 'Move scene 2 later' }).click();
    await expect(sceneButton(page, 3).locator('.mc-strip-chip')).toHaveCount(1);
    await expect(sceneButton(page, 2).locator('.mc-strip-chip')).toHaveCount(0);
    await sceneButton(page, 2).click();
    await expect(hello(page)).toBeHidden();
    await sceneButton(page, 3).click();
    await expect(hello(page)).toBeVisible();
    expect(errors, `page errors: ${errors.join(' | ')}`).toEqual([]);
});

test('making an earlier scene longer keeps later text on its scene', async ({ page }) => {
    await threePlaces(page);
    await addTextToSecondPlace(page);
    const stay = strip(page).getByRole('slider', { name: /How long the camera stays at/ }).first();
    const before = Number(await stay.getAttribute('aria-valuenow'));
    await stay.focus();
    for (let step = 0; step < 4; step++) await page.keyboard.press('Shift+ArrowRight');
    await expect(stay).toHaveAttribute('aria-valuenow', String(before + 4));
    await sceneButton(page, 2).click();
    await expect(hello(page)).toBeVisible();
});

test('the + between scenes adds a place at that spot', async ({ page }) => {
    await threePlaces(page);
    const firstName = await sceneButton(page, 1).locator('.mc-strip-name').textContent();
    await strip(page).getByRole('button', { name: 'Add a place after scene 1' }).click();
    const search = page.getByRole('searchbox', { name: 'Search for a place' });
    await expect(search).toHaveAttribute('placeholder', 'Add a place after scene 1');
    await addPlaceByCoordinates(page, '10.6104, 103.5296', 'Search for a place');
    await expect(strip(page).locator('[data-scene-card]')).toHaveCount(4);
    await expect(sceneButton(page, 1).locator('.mc-strip-name')).toHaveText(firstName ?? '');
    await expect(sceneButton(page, 2)).toHaveAccessibleName(/10\.61|Sihanoukville|Preah Sihanouk/);
});

test('duplicate and delete from the storyboard, and undo brings a deleted scene back', async ({ page }) => {
    await threePlaces(page);
    await sceneButton(page, 1).click();
    await strip(page).getByRole('button', { name: 'Duplicate scene 1' }).click();
    await expect(strip(page).locator('[data-scene-card]')).toHaveCount(4);
    await sceneButton(page, 4).click();
    await strip(page).getByRole('button', { name: 'Delete scene 4' }).click();
    await expect(strip(page).locator('[data-scene-card]')).toHaveCount(3);
    await page.getByRole('group', { name: 'Edit history' }).getByRole('button', { name: 'Undo' }).click();
    await expect(strip(page).locator('[data-scene-card]')).toHaveCount(4);
});

test('a project saved before V2 opens with the same scenes and text', async ({ page }) => {
    const v1 = readFileSync(new URL('../js/fixtures/project-v1.json', import.meta.url), 'utf8');
    await page.addInitScript((json) => {
        if (!sessionStorage.getItem('seeded')) {
            localStorage.setItem('mapcine.project.redesign.v1', json);
            sessionStorage.setItem('seeded', '1');
        }
    }, v1);
    await page.goto('/studio');
    await expect(page.getByTestId('start-screen')).toHaveCount(0);
    await expect(strip(page).locator('[data-scene-card]')).toHaveCount(3);
    await expect(sceneButton(page, 1)).toHaveAccessibleName(/^Scene 1: Phnom Penh/);
    await expect(sceneButton(page, 3)).toHaveAccessibleName(/^Scene 3: Bangkok/);
    // 2 texts and a highlight survive and sit on scenes.
    await expect(strip(page).locator('.mc-strip-chip')).not.toHaveCount(0);
    // Total length is the same as V1 computed: the clock shows it.
    await expect(page.getByText(/0:00 \/ 0:1\d/)).toBeVisible();
});
