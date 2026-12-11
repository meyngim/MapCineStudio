import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { logoRect, paintStory, sceneStarts, storyCaptions } from '@/data/story-paint';
import type { Timeline } from '@/data/timeline';
import { ensureStoryFonts, loadImage } from '@/lib/story-assets';
import { useStudioStore } from '@/stores/studio-store';

type StoryLayerProps = {
    frame: { width: number; height: number };
    timeline: Timeline;
    time: number;
    playing: boolean;
    // While the Titles tool is open the logo can be dragged into place.
    logoEditable: boolean;
};

// Draws title and end cards, on-screen captions, the logo, and transitions
// over the map preview with the same painter the export uses.
export default function StoryLayer({ frame, timeline, time, playing, logoEditable }: StoryLayerProps) {
    const story = useStudioStore((state) => state.story);
    const destinations = useStudioStore((state) => state.destinations);
    const changeStory = useStudioStore((state) => state.changeStory);
    const endHistoryGroup = useStudioStore((state) => state.endHistoryGroup);
    const canvas = useRef<HTMLCanvasElement>(null);
    const [logo, setLogo] = useState<HTMLImageElement>();
    const [fontsVersion, setFontsVersion] = useState(0);
    const captions = useMemo(() => storyCaptions(timeline.callouts, destinations), [timeline.callouts, destinations]);
    const starts = useMemo(() => sceneStarts(timeline.stops), [timeline.stops]);
    const { width, height } = frame;

    useEffect(() => {
        ensureStoryFonts();
        const redraw = () => setFontsVersion((version) => version + 1);
        document.fonts.addEventListener('loadingdone', redraw);
        return () => document.fonts.removeEventListener('loadingdone', redraw);
    }, []);

    const src = story?.logo?.src;
    useEffect(() => {
        let current = true;
        if (!src) {
            setLogo(undefined);
            return;
        }
        void loadImage(src).then((image) => { if (current) setLogo(image); }).catch(() => { if (current) setLogo(undefined); });
        return () => { current = false; };
    }, [src]);

    useEffect(() => {
        const element = canvas.current;
        const ctx = element?.getContext('2d');
        if (!element || !ctx) return;
        const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1)) * 1.5;
        if (element.width !== Math.round(width * ratio)) element.width = Math.round(width * ratio);
        if (element.height !== Math.round(height * ratio)) element.height = Math.round(height * ratio);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, element.width, element.height);
        if (!story) return;
        ctx.scale(ratio, ratio);
        const painted = paintStory(ctx, { width, height, time, total: timeline.total, story, captions, sceneStarts: starts, logo, still: !playing });
        element.dataset.painted = painted.map(({ id }) => id).join(' ');
    }, [story, captions, starts, time, timeline.total, width, height, logo, fontsVersion, playing]);

    const rect = story && logo ? logoRect({ width, height, story, logo }) : undefined;
    const drag = useRef<{ x: number; y: number; startX: number; startY: number; scale: number }>(undefined);

    function startDrag(event: ReactPointerEvent<HTMLButtonElement>) {
        const settings = story?.logo;
        const bounds = canvas.current?.getBoundingClientRect();
        if (!settings || !bounds) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, startX: settings.x, startY: settings.y, scale: bounds.width / width };
    }
    function moveDrag(event: ReactPointerEvent<HTMLButtonElement>) {
        const state = drag.current;
        if (!state) return;
        const x = Math.max(0, Math.min(1, state.startX + (event.clientX - state.x) / state.scale / width));
        const y = Math.max(0, Math.min(1, state.startY + (event.clientY - state.y) / state.scale / height));
        changeStory((current) => current.logo ? { ...current, logo: { ...current.logo, x, y } } : current, 'logo-drag');
    }
    function endDrag() {
        drag.current = undefined;
        endHistoryGroup();
    }
    function nudge(dx: number, dy: number) {
        changeStory((current) => current.logo ? {
            ...current, logo: { ...current.logo, x: Math.max(0, Math.min(1, current.logo.x + dx)), y: Math.max(0, Math.min(1, current.logo.y + dy)) },
        } : current, 'logo-nudge');
    }

    return (
        <div className="mc-video-composition mc-story-layer" style={{ width, height }}>
            <canvas ref={canvas} data-testid="story-layer" aria-hidden="true" style={{ width, height }} />
            {logoEditable && rect && (
                <button type="button" className="mc-logo-handle" aria-label="Logo position. Drag, or use the arrow keys, to move it."
                    style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
                    onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
                    onKeyDown={(event) => {
                        const step = event.shiftKey ? 0.05 : 0.01;
                        const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
                        const move = moves[event.key];
                        if (!move) return;
                        event.preventDefault();
                        nudge(...move);
                    }}
                    onKeyUp={endHistoryGroup} />
            )}
        </div>
    );
}
