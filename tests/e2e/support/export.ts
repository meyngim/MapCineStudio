import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// Files that make videos run on the machine's real GPU (Metal, macOS): on the emulated one
// (the default in playwright.config.ts) copying each frame out takes ~0.3 s,
// which makes a full parallel run time out. E2E_SOFTWARE_GPU=1 keeps the
// emulated GPU for machines without one.
export const exportBrowser = process.env.E2E_SOFTWARE_GPU
    ? {}
    : { launchOptions: { args: ['--use-angle=metal', '--ignore-gpu-blocklist'] } };

// V6 export flow: make the video, see the preview, then download it.
// Returns the downloaded file's path. Tests that only need a working video
// use 720p: the test browser draws the map on an emulated GPU, where every
// 1080p frame is slow to copy.
export async function makeAndDownload(page: Page, { quality = '720p', timeout = 240_000 }: { quality?: '720p' | '1080p'; timeout?: number } = {}) {
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    await expect(dialog.getByTestId('export-method')).not.toHaveAttribute('data-method', 'checking');
    if (quality === '720p') {
        await dialog.getByText('More settings').click();
        await dialog.getByRole('button', { name: '720p', exact: true }).click();
        await expect(dialog.getByTestId('export-method')).not.toHaveAttribute('data-method', 'checking');
    }
    await dialog.getByRole('button', { name: /^Make .* video$/ }).click();
    await expect(dialog.getByTestId('export-preview')).toBeVisible({ timeout });
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: /^Download (MP4|WebM)$/ }).click();
    return (await download).path();
}
