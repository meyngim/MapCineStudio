import { createKeyframe, cameraLimits } from '@/data/camera-presets';
import { angularDelta, clamp, distanceKm, minimumFlightSeconds, recommendedFlightSeconds } from '@/data/flight-math';
import { durationLimits, travelDefaults } from '@/data/routes';
import { withoutCenter } from '@/data/scene-view';
import type { Coordinate } from '@/data/routes';
import type { Callout, CameraEasing, CameraKeyframe, Destination, Highlight, NarrationMetadata, TripTiming } from '@/types/project';

type CameraTrip = TripTiming & { narration?: NarrationMetadata; highlights: Highlight[]; callouts: Callout[] };
type Span = { kind: 'flight' | 'opening' | 'hold'; id: string; base: number; min: number; max: number };
type TripPreset = { id: string; name: string; hint: string; easing: CameraEasing; pace: number; zoom: number; tilt: number; hold: number; finalHold: number };

export const tripCameraPresets = [
    { id: 'cinematic-flight', name: 'Cinematic Flight', hint: 'Lift, cross the map, then settle into each stop.', easing: 'Smooth', pace: 1, zoom: .3, tilt: 22, hold: .62, finalHold: 1.35 },
    { id: 'gentle-glide', name: 'Gentle Glide', hint: 'Slower moves with a closer, calmer view.', easing: 'Glide', pace: 1.2, zoom: .7, tilt: 14, hold: .8, finalHold: 1.6 },
    { id: 'wide-atlas', name: 'Wide Atlas', hint: 'Wider coverage with less tilt, for geography-first shots.', easing: 'Atlas', pace: 1.09, zoom: -1.1, tilt: 5, hold: .8, finalHold: 1.45 },
] as const satisfies readonly TripPreset[];
export type TripCameraPresetId = (typeof tripCameraPresets)[number]['id'];

export function getTripCameraPreset(id: unknown) {
    return tripCameraPresets.find((preset) => preset.id === id);
}

export type TripCameraStyle = { id: TripCameraPresetId; name: string; customizedStops: string[] };

export function describeTripCameraStyle(id: unknown, destinations: Destination[], keyframes: TripTiming['keyframes']): TripCameraStyle | undefined {
    const preset = getTripCameraPreset(id);
    if (!preset || destinations.length < 2) return;
    const customizedStops = destinations.flatMap((stop, index) => {
        const actual = keyframes[stop.id];
        const baseline = frameFor(preset, stop, index, destinations);
        const differs = !actual || actual.easing !== baseline.easing || !!actual.center
            || (['zoom', 'tilt', 'bearing'] as const).some((field) => Math.abs(actual[field] - baseline[field]) > .005);
        return differs ? [stop.id] : [];
    });
    return { id: preset.id, name: preset.name, customizedStops };
}

export function inferTripCameraPreset(destinations: Destination[], keyframes: TripTiming['keyframes']) {
    // Older projects didn't save a preset ID. Only identify a preset when every stop matches it.
    return tripCameraPresets.find(({ id }) => describeTripCameraStyle(id, destinations, keyframes)?.customizedStops.length === 0)?.id;
}

function coordinate({ lng, lat }: Destination): Coordinate { return [lng, lat]; }

function spansFor(trip: CameraTrip, preset?: TripPreset): Span[] {
    return trip.destinations.flatMap((stop, index) => {
        const frame = trip.keyframes[stop.id] ?? createKeyframe(stop);
        const last = index === trip.destinations.length - 1;
        const incoming = trip.routes[index - 1];
        const spans: Span[] = [];
        if (incoming && incoming.duration > 0) {
            const previous = trip.destinations[index - 1];
            const km = distanceKm(coordinate(previous), coordinate(stop));
            const fly = incoming.kind === 'Route' && incoming.travelMode === 'Fly';
            const speed = preset ? 1 : frame.flightSpeed;
            const existing = incoming.duration / frame.flightSpeed;
            const min = fly ? Math.max(durationLimits.min / speed, minimumFlightSeconds(km)) : Math.min(existing, .7);
            spans.push({ kind: 'flight', id: incoming.id,
                base: preset && fly ? recommendedFlightSeconds(km) * preset.pace : existing,
                min, max: Math.max(min, durationLimits.max / speed, existing) });
        } else if (index === 0 && trip.earthZoomOpening) {
            spans.push({ kind: 'opening', id: stop.id,
                base: travelDefaults.Fly.duration / frame.flightSpeed,
                min: travelDefaults.Fly.duration / cameraLimits.flightSpeed.max,
                max: travelDefaults.Fly.duration / cameraLimits.flightSpeed.min });
        }
        if (last || frame.holdSeconds > 0 || preset) {
            const base = preset ? (last ? preset.finalHold : preset.hold) : frame.holdSeconds;
            spans.push({ kind: 'hold', id: stop.id, base,
                min: last ? .65 : Math.min(.2, base),
                max: Math.max(base, last ? 30 : 15) });
        }
        return spans;
    });
}

function sum(spans: Span[], key: 'min' | 'max' | 'base') {
    return spans.reduce((total, span) => total + span[key], 0);
}

function bounds(spans: Span[], narration?: NarrationMetadata) {
    if (!spans.length) return { min: 0, max: 0 };
    const min = Math.ceil(Math.max(narration?.duration ?? 0, sum(spans, 'min')) * 10 - 1e-8) / 10;
    const limit = spans.at(-1);
    if (limit && min > sum(spans, 'max')) limit.max += min + 15 - sum(spans, 'max');
    return { min, max: Math.max(min, Math.floor(sum(spans, 'max') * 10 + 1e-8) / 10) };
}

export function durationBounds(trip: CameraTrip) { return bounds(spansFor(trip), trip.narration); }

export function allocateDurations(spans: Pick<Span, 'base' | 'min' | 'max'>[], target: number) {
    const weights = spans.map(({ base }) => Math.max(.1, base));
    const duration = (scale: number, index: number) => clamp(weights[index] * scale, spans[index].min, spans[index].max);
    let low = 0;
    let high = spans.reduce((maximum, { max }, index) => Math.max(maximum, max / weights[index]), 1);
    for (let iteration = 0; iteration < 55; iteration++) {
        const middle = (low + high) / 2;
        if (spans.reduce((total, _, index) => total + duration(middle, index), 0) < target) low = middle;
        else high = middle;
    }
    return spans.map((_, index) => duration((low + high) / 2, index));
}

function frameFor(preset: TripPreset, stop: Destination, index: number, stops: Destination[], current?: CameraKeyframe): CameraKeyframe {
    const last = index === stops.length - 1;
    const directionFrom = stops[Math.max(0, index - 1)];
    const directionTo = stops[Math.min(stops.length - 1, index + 1)];
    const east = angularDelta(directionFrom.lng, directionTo.lng);
    // A preset frames each place itself, so a custom view centre is dropped.
    return {
        ...createKeyframe(stop), ...withoutCenter(current ?? createKeyframe(stop)),
        // Area stops stay regional; a street-scale stop doesn't get an extreme zoom.
        zoom: clamp(stop.zoom + preset.zoom + (last ? .6 : 0), preset.id === 'wide-atlas' ? 2.5 : 3, preset.id === 'wide-atlas' ? 10 : 13),
        tilt: last ? Math.round(preset.tilt * .6) : preset.tilt,
        bearing: Math.sign(east) * Math.min(Math.abs(east) * 3, preset.tilt / 2),
        easing: preset.easing,
        flightSpeed: 1,
    };
}

// The camera a scene gets back from "Reset this scene": the trip style's
// framing when one is applied, otherwise a straight-down view of the place.
// Timing (how long it stays, how fast it travels) is kept.
export function resetSceneKeyframe(stops: Destination[], index: number, current: CameraKeyframe, presetId?: TripCameraPresetId): CameraKeyframe {
    const stop = stops[index];
    const preset = getTripCameraPreset(presetId);
    const timing = { holdSeconds: current.holdSeconds, flightSpeed: current.flightSpeed, holdMotion: current.holdMotion };
    if (preset && stops.length > 1) return { ...frameFor(preset, stop, index, stops), ...timing };
    return { ...createKeyframe(stop), ...timing, easing: current.easing };
}

export function retimeCameraTrip(trip: CameraTrip, seconds?: number, presetId?: TripCameraPresetId) {
    if (!trip.destinations.length) return {};
    const preset = getTripCameraPreset(presetId);
    if (!preset && (seconds === undefined || !Number.isFinite(seconds))) return {};
    const spans = spansFor(trip, preset);
    const { min, max } = bounds(spans, trip.narration);
    const oldTrip = spansFor(trip);
    const oldTotal = sum(oldTrip, 'base');
    const suggested = preset && !trip.narration ? Math.round(sum(spans, 'base') * 10) / 10 : oldTotal;
    const target = clamp(seconds ?? suggested, min, max);
    const values = allocateDurations(spans, target);
    const secondsByRoute = new Map<string, number>();
    const keyframes = { ...trip.keyframes };

    if (preset) trip.destinations.forEach((stop, index) => { keyframes[stop.id] = frameFor(preset, stop, index, trip.destinations, keyframes[stop.id]); });
    trip.destinations.forEach((stop) => { keyframes[stop.id] ??= createKeyframe(stop); });
    const routes = trip.routes.map((route) => ({ ...route }));
    const incomingById = new Map(trip.routes.map(({ id, toId }) => [id, toId]));
    spans.forEach(({ kind, id }, index) => {
        const value = values[index];
        if (kind === 'flight') {
            const toId = incomingById.get(id);
            if (toId) secondsByRoute.set(id, value * keyframes[toId].flightSpeed);
        } else if (kind === 'hold') keyframes[id] = { ...keyframes[id], holdSeconds: value };
        else keyframes[id] = { ...keyframes[id], flightSpeed: travelDefaults.Fly.duration / value };
    });
    routes.forEach((route) => { route.duration = secondsByRoute.get(route.id) ?? route.duration; });

    // Text and highlights follow their original flight/hold without narration.
    // With narration they keep their original audio cue times.
    const retimed = new Map(spans.map(({ kind, id }, index) => [`${kind}:${id}`, values[index]]));
    function remap(time: number) {
        let before = 0;
        let after = 0;
        for (const span of oldTrip) {
            const length = retimed.get(`${span.kind}:${span.id}`) ?? 0;
            if (span.base > 0 && time < before + span.base) return after + (time - before) / span.base * length;
            before += span.base;
            after += length;
        }
        return target + Math.max(0, time - oldTotal);
    }
    function move<T extends Highlight | Callout>(items: T[]) {
        return trip.narration ? items : items.map((item) => ({ ...item, startSeconds: remap(item.startSeconds), endSeconds: remap(item.endSeconds) }));
    }

    return { keyframes, routes, highlights: move(trip.highlights), callouts: move(trip.callouts) };
}
