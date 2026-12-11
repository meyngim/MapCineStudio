import { circlePolygon } from '@/data/boundaries';
import { distanceKm } from '@/data/flight-math';
import type { Callout, CameraKeyframe, CustomPin, Destination, Highlight, StorySettings } from '@/types/project';

// "Make it yours" (V5): replace one placeholder place of a template with the
// user's own. The scene keeps its id, so its camera style, route, timing and
// anchored text stay. Text that names the old place is renamed, and circle
// highlights and pins that belong to the place move with it.

export type SwapPlace = { name: string; lng: number; lat: number };
type SwapState = {
    title: string;
    destinations: Destination[];
    keyframes: Record<string, CameraKeyframe>;
    highlights: Highlight[];
    callouts: Callout[];
    customPins: CustomPin[];
    story?: StorySettings;
};

function escape(text: string) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Replaces the old name (and its UPPERCASE form) with the new one.
export function renameIn(text: string, from: string, to: string) {
    if (!from.trim() || from === to) return text;
    return text
        .replace(new RegExp(escape(from.toUpperCase()), 'g'), to.toUpperCase())
        .replace(new RegExp(escape(from), 'gi'), to);
}

// The stop a point belongs to: the nearest one, if within `maxKm`.
function owner(stops: Destination[], point: [number, number], maxKm: number) {
    let best: Destination | undefined;
    let nearest = maxKm;
    for (const stop of stops) {
        const km = distanceKm([stop.lng, stop.lat], point);
        if (km <= nearest) {
            best = stop;
            nearest = km;
        }
    }
    return best;
}

export function swapStop<State extends SwapState>(state: State, id: string, place: SwapPlace): Partial<SwapState> {
    const old = state.destinations.find((stop) => stop.id === id);
    if (!old) return {};
    const dLng = place.lng - old.lng;
    const dLat = place.lat - old.lat;
    const move = ([lng, lat]: [number, number]): [number, number] => [lng + dLng, Math.max(-85, Math.min(85, lat + dLat))];
    const rename = (text: string) => renameIn(text, old.name, place.name);

    const destinations = state.destinations.map((stop) => stop.id === id ? { ...stop, name: place.name, lng: place.lng, lat: place.lat } : stop);
    // The framing offset belonged to the old place; the new one is centred.
    const keyframe = state.keyframes[id];
    const keyframes = keyframe?.center ? { ...state.keyframes, [id]: (({ center: _center, ...rest }) => rest)(keyframe) } : state.keyframes;

    const highlights = state.highlights.map((item) => {
        if (item.source !== 'circle' || !item.center || !item.radiusKm) return item;
        if (owner(state.destinations, item.center, Math.max(300, item.radiusKm * 2))?.id !== id) return item;
        const center = move(item.center);
        return { ...item, name: rename(item.name), center, geojson: circlePolygon(center, item.radiusKm) };
    });
    const customPins = state.customPins.map((pin) => owner(state.destinations, [pin.lng, pin.lat], 50)?.id === id
        ? (() => { const [lng, lat] = move([pin.lng, pin.lat]); return { ...pin, lng, lat, label: rename(pin.label) }; })()
        : pin);
    const callouts = state.callouts.map((item) => ({ ...item, text: rename(item.text) }));
    const story = state.story && {
        ...state.story,
        ...(state.story.titleCard ? { titleCard: { ...state.story.titleCard, title: rename(state.story.titleCard.title), subtitle: rename(state.story.titleCard.subtitle) } } : {}),
        ...(state.story.endCard ? { endCard: { ...state.story.endCard, title: rename(state.story.endCard.title), subtitle: rename(state.story.endCard.subtitle) } } : {}),
    };
    return { title: rename(state.title), destinations, keyframes, highlights, customPins, callouts, ...(story ? { story } : {}) };
}
