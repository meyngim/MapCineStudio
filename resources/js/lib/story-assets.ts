import { storyFont, storyFontsUrl, textStyle } from '@/data/story-styles';
import type { FontId, StorySettings } from '@/types/project';

// Loads the card and caption fonts (Google Fonts, OFL) the first time the
// studio needs them, and the logo picture.

export function ensureStoryFonts() {
    if (typeof document === 'undefined' || document.getElementById('mc-story-fonts')) return;
    const link = document.createElement('link');
    link.id = 'mc-story-fonts';
    link.rel = 'stylesheet';
    link.href = storyFontsUrl();
    document.head.append(link);
}

export function usedFonts(story: StorySettings | undefined): FontId[] {
    if (!story) return [];
    const cards = [story.titleCard, story.endCard].filter((card) => card?.enabled);
    return [...new Set([story.font, ...cards.map((card) => card?.font ?? textStyle(card?.style).font)])];
}

// Waits (up to `timeoutMs`) for the fonts a project uses, so the export
// never draws a frame in a fallback font.
export async function waitForStoryFonts(story: StorySettings | undefined, timeoutMs = 4000) {
    ensureStoryFonts();
    const loads = usedFonts(story).flatMap((id) => storyFont(id).weights.map((weight) =>
        document.fonts.load(`${weight} 40px "${storyFont(id).family}"`)));
    await Promise.race([Promise.allSettled(loads), new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('The picture could not be read.'));
        image.src = src;
    });
}

// Downscales an uploaded logo to at most `max` pixels on its long side and
// returns a PNG data URL small enough to save with the project.
export async function logoDataUrl(file: File, max = 480) {
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) throw new Error('Choose a PNG, JPG, WebP, GIF or SVG picture.');
    if (file.size > 8_000_000) throw new Error('Choose a picture up to 8 MB.');
    const url = URL.createObjectURL(file);
    try {
        const image = await loadImage(url);
        const scale = Math.min(1, max / Math.max(image.naturalWidth || max, image.naturalHeight || max));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((image.naturalWidth || max) * scale));
        canvas.height = Math.max(1, Math.round((image.naturalHeight || max) * scale));
        canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
    } finally {
        URL.revokeObjectURL(url);
    }
}
