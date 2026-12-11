import type { Timeline } from '@/data/timeline';
import type { OverlayAnchor, OverlayTiming } from '@/types/project';

// Text and highlights belong to a scene (V3). An anchor says which scene, and
// where inside it: `offset` is measured from the moment the camera arrives
// (the start of its stay), so a caption still appears on arrival when the
// travel before it gets longer or shorter. `fit: 'stay'` means "for the whole
// stay", so the caption also grows and shrinks with the scene.
//
// startSeconds and endSeconds are kept on every item as the resolved times.
// The timeline, playback and export read only those, so nothing else in the
// studio needs to know about anchors. The store re-resolves them after every
// edit that changes scene timing (syncOverlays below).

type Anchored = OverlayTiming & { id: string; anchor?: OverlayAnchor };
type Stop = Timeline['stops'][number];

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const tidy = (value: number) => Number(value.toFixed(6));

// The scene playing at this moment. Before the start it is the first scene,
// after the end the last one.
function sceneAt(timeline: Pick<Timeline, 'stops'>, time: number): Stop | undefined {
    return timeline.stops.find((stop) => time < stop.end) ?? timeline.stops.at(-1);
}

export function anchorAt(timeline: Pick<Timeline, 'stops'>, startSeconds: number, endSeconds: number): OverlayAnchor | undefined {
    const stop = sceneAt(timeline, startSeconds);
    if (!stop) return undefined;
    const { hold } = stop;
    const fillsStay = hold.end > hold.start && close(startSeconds, hold.start) && close(endSeconds, hold.end);
    return {
        sceneId: stop.destination.id,
        offset: tidy(startSeconds - hold.start),
        length: tidy(Math.max(0, endSeconds - startSeconds)),
        ...(fillsStay ? { fit: 'stay' as const } : {}),
    };
}

export function resolveAnchor(timeline: Pick<Timeline, 'stops'>, anchor: OverlayAnchor): OverlayTiming | undefined {
    const stop = timeline.stops.find(({ destination }) => destination.id === anchor.sceneId);
    if (!stop) return undefined;
    if (anchor.fit === 'stay') return { startSeconds: stop.hold.start, endSeconds: stop.hold.end };
    const startSeconds = tidy(Math.max(0, stop.hold.start + anchor.offset));
    return { startSeconds, endSeconds: tidy(startSeconds + anchor.length) };
}

// Gives every item an anchor that matches its current times. Used on load
// (older projects and templates have none) and after a direct timing edit.
// An anchor that still lands on the item's times is kept as it is.
export function anchorItems<Item extends Anchored>(items: Item[], timeline: Pick<Timeline, 'stops'>): Item[] {
    return items.map((item) => {
        if (item.anchor) {
            const resolved = resolveAnchor(timeline, item.anchor);
            if (resolved && close(resolved.startSeconds, item.startSeconds) && close(resolved.endSeconds, item.endSeconds)) return item;
        }
        const anchor = anchorAt(timeline, item.startSeconds, item.endSeconds);
        if (!anchor) {
            if (!item.anchor) return item;
            const copy = { ...item };
            delete copy.anchor;
            return copy;
        }
        return item.anchor && sameAnchor(item.anchor, anchor) ? item : { ...item, anchor };
    });
}

function sameAnchor(a: OverlayAnchor, b: OverlayAnchor) {
    return a.sceneId === b.sceneId && close(a.offset, b.offset) && close(a.length, b.length) && a.fit === b.fit;
}

export type OverlaySyncMode = 'scene' | 'time';

// After an edit: items whose own timing was not edited follow their scene
// (mode 'scene'); items the user just retimed, items whose scene is gone, and
// every item in 'time' mode (projects with narration, where text follows the
// voice) keep their times and get a fresh anchor.
export function syncOverlays<Item extends Anchored>(
    items: Item[], previous: Item[] | undefined, timeline: Pick<Timeline, 'stops'>, mode: OverlaySyncMode,
): Item[] {
    const before = new Map((previous ?? []).map((item) => [item.id, item]));
    let changed = false;
    const next = items.map((item) => {
        const old = before.get(item.id);
        const retimed = !old || !close(old.startSeconds, item.startSeconds) || !close(old.endSeconds, item.endSeconds);
        let result = item;
        if (mode === 'scene' && item.anchor && !retimed) {
            const resolved = resolveAnchor(timeline, item.anchor);
            if (resolved && (!close(resolved.startSeconds, item.startSeconds) || !close(resolved.endSeconds, item.endSeconds))) {
                result = { ...item, ...resolved };
            } else if (!resolved) {
                result = anchorItems([item], timeline)[0];
            }
        } else {
            result = anchorItems([item], timeline)[0];
        }
        if (result !== item) changed = true;
        return result;
    });
    return changed ? next : items;
}
