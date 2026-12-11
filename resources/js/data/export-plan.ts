import type { ExportQuality } from './video-frame';

// Export planning for V6: where the video is going, which frames to draw,
// and which codec settings to ask the browser for. No browser APIs here.

export type DestinationPreset = {
    id: 'youtube' | 'vertical' | 'feed' | 'square';
    label: string;
    detail: string;
    aspect: '16:9' | '9:16' | '4:5' | '1:1';
    quality: ExportQuality;
    frameRate: 30 | 60;
    // Areas the app's own buttons and captions cover, as shares of the frame.
    covered: { top: number; bottom: number; right: number };
};

export const destinationPresets: DestinationPreset[] = [
    { id: 'youtube', label: 'YouTube', detail: '16:9 · 1080p · 30 fps', aspect: '16:9', quality: '1080p', frameRate: 30, covered: { top: 0, bottom: 0.1, right: 0 } },
    { id: 'vertical', label: 'TikTok, Reels, Shorts', detail: '9:16 · 1080 × 1920 · 30 fps', aspect: '9:16', quality: '1080p', frameRate: 30, covered: { top: 0.12, bottom: 0.2, right: 0.14 } },
    { id: 'feed', label: 'Instagram feed', detail: '4:5 · 1080 × 1350 · 30 fps', aspect: '4:5', quality: '1080p', frameRate: 30, covered: { top: 0, bottom: 0.08, right: 0 } },
    { id: 'square', label: 'Square', detail: '1:1 · 1080 × 1080 · 30 fps', aspect: '1:1', quality: '1080p', frameRate: 30, covered: { top: 0, bottom: 0.08, right: 0 } },
];

export function presetForAspect(aspect: string) {
    return destinationPresets.find((preset) => preset.aspect === aspect);
}

// One frame every 1/fps seconds from 0, and a last frame exactly at the end,
// so the final pose (end card, last place) is in the video.
export function frameCount(total: number, fps: number) {
    return Math.max(1, Math.round(total * fps) + 1);
}

export function frameTime(index: number, fps: number, total: number) {
    return Math.min(total, index / fps);
}

// H.264 profiles to try, best first. Level 4.2 covers 1080p at 60 fps and
// 1080 × 1920 portrait; the lower ones are for browsers that refuse it.
export const videoCodecs = ['avc1.64002a', 'avc1.640028', 'avc1.4d0028', 'avc1.42e01f'];

export const keyFrameSeconds = 2;

// Seconds left, from how long the frames done so far took.
export function timeLeft(done: number, count: number, elapsedMs: number) {
    if (done < 5 || elapsedMs <= 0) return undefined;
    return Math.max(0, Math.round((count - done) * (elapsedMs / done) / 1000));
}

// The frame used for the poster image: just after the title card, or a third
// of the way in when there is none.
export function posterTime(total: number, titleEnd?: number) {
    return Math.min(total, titleEnd !== undefined ? titleEnd + 0.6 : total / 3);
}
