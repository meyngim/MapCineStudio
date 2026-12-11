import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { exportBrowser, makeAndDownload } from './support/export';

test.use(exportBrowser);

// V6: export that just works. A destination preset sets the shape, the video
// is made frame by frame (no dropped frames), previewed, then downloaded.
// Browsers without WebCodecs fall back to real-time recording.

async function addPlace(page: Page, coordinates: string, searchName: string) {
    await page.getByRole('searchbox', { name: searchName }).fill(coordinates);
    await page.getByRole('button', { name: 'Search places' }).click();
    await page.getByRole('list', { name: 'Search results' }).getByRole('button').first().click();
}

async function twoPlaces(page: Page) {
    await page.goto('/studio');
    await addPlace(page, '11.5564, 104.9282', 'Where to first?');
    await addPlace(page, '13.3671, 103.8552', 'Search for a place');
    await expect(page.getByRole('region', { name: 'Place list' }).getByRole('listitem')).toHaveCount(2);
}

// Sample count of every track in an MP4 ('stsz' box: size, type, version
// and flags, sample size, sample count).
function sampleCounts(file: string) {
    const bytes = readFileSync(file);
    const counts: number[] = [];
    for (let at = bytes.indexOf('stsz'); at >= 0; at = bytes.indexOf('stsz', at + 4)) {
        counts.push(bytes.readUInt32BE(at + 12));
    }
    return counts;
}

test('a vertical video is made frame by frame with every frame in it', async ({ page }) => {
    test.setTimeout(420_000);
    await twoPlaces(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });

    await dialog.getByRole('radio', { name: /TikTok, Reels, Shorts/ }).click();
    await expect(dialog.getByRole('radio', { name: /TikTok, Reels, Shorts/ })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog).toContainText('9:16 · 1080 × 1920');
    await expect(dialog.getByTestId('safe-zones')).toContainText('clear area');
    const method = dialog.getByTestId('export-method');
    await expect(method).toHaveAttribute('data-method', 'frames');
    const frames = Number(await method.getAttribute('data-frames'));
    expect(frames).toBeGreaterThan(60);

    const file = await makeAndDownload(page, { quality: '1080p', timeout: 400_000 });
    expect(sampleCounts(file)).toEqual([frames]);
    const size = await dialog.getByTestId('export-preview').evaluate((video: HTMLVideoElement) => new Promise<number[]>((resolve) => {
        if (video.readyState >= 1) resolve([video.videoWidth, video.videoHeight]);
        else video.addEventListener('loadedmetadata', () => resolve([video.videoWidth, video.videoHeight]), { once: true });
    }));
    expect(size).toEqual([1080, 1920]);
    await expect(dialog.getByRole('button', { name: 'Save cover picture' })).toBeVisible();
});

test('an export can be cancelled and started again', async ({ page }) => {
    await twoPlaces(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    await expect(dialog.getByTestId('export-method')).toHaveAttribute('data-method', 'frames');
    await dialog.getByRole('button', { name: 'Make MP4 video' }).click();
    await expect(dialog.getByRole('status')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel export' }).first().click();
    await expect(dialog.getByRole('button', { name: 'Make MP4 video' })).toBeVisible();
    await expect(dialog.getByTestId('export-preview')).toHaveCount(0);
});

test('without WebCodecs the video is recorded in real time instead', async ({ page }) => {
    test.setTimeout(300_000);
    await page.addInitScript(() => {
        // @ts-expect-error simulating a browser without WebCodecs
        delete window.VideoEncoder;
    });
    await twoPlaces(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    await expect(dialog.getByTestId('export-method')).toHaveAttribute('data-method', 'realtime');
    const file = await makeAndDownload(page);
    expect(readFileSync(file).length).toBeGreaterThan(20_000);
});
