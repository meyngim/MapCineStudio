import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { pinIcons } from '@/components/mapcine/studio/pin-icons';
import type { CustomPin } from '@/types/project';
import { loadImage } from './story-assets';

// Pictures of the pin icons for the export canvas, which cannot draw the DOM
// markers the studio shows. Each icon is rendered once to SVG markup.
export async function pinImages(pins: CustomPin[]) {
    const images = new Map<string, HTMLImageElement>();
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
        for (const { type, color } of pins) {
            const key = `${type}:${color}`;
            if (images.has(key)) continue;
            const Icon = pinIcons[type];
            flushSync(() => root.render(<Icon size={32} color={color} strokeWidth={2} xmlns="http://www.w3.org/2000/svg" />));
            const markup = host.innerHTML;
            try {
                images.set(key, await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`));
            } catch { /* drawn without its icon */ }
        }
    } finally {
        root.unmount();
    }
    return images;
}
