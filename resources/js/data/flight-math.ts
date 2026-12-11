import type { Coordinate } from '@/data/routes';

export type FlightFrame = { center: Coordinate; zoom: number; pitch: number; bearing: number };
export type FlightViewport = { width: number; height: number };
export type FlightProfile = 'cinematic' | 'glide' | 'atlas';

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const angularDelta = (from: number, to: number) => ((to - from + 180) % 360 + 360) % 360 - 180;
export const smootherStep = (t: number) => {
    const x = clamp(t, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
};

function unitVector([lng, lat]: Coordinate) {
    const latitude = lat * Math.PI / 180;
    const longitude = lng * Math.PI / 180;
    return [Math.cos(latitude) * Math.cos(longitude), Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude)];
}

export function greatCirclePoint(from: Coordinate, to: Coordinate, progress: number): Coordinate {
    if (progress <= 0) return from;
    if (progress >= 1) return to;
    const start = unitVector(from);
    const end = unitVector(to);
    const dot = start.reduce((sum, value, index) => sum + value * end[index], 0);
    const tangent = end.map((value, index) => value - dot * start[index]);
    const length = Math.hypot(...tangent);
    const angle = Math.atan2(length, dot);
    if (angle < 1e-9) return from;

    // Use the eastward great circle when two points are true antipodes.
    const longitude = from[0] * Math.PI / 180;
    const direction = length > 1e-9 ? tangent.map((value) => value / length) : [-Math.sin(longitude), Math.cos(longitude), 0];
    const distance = angle * progress;
    const [x, y, z] = start.map((value, index) => value * Math.cos(distance) + direction[index] * Math.sin(distance));
    return [Math.atan2(y, x) * 180 / Math.PI, Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI];
}

export function distanceKm(from: Coordinate, to: Coordinate) {
    const start = unitVector(from);
    const end = unitVector(to);
    return 6371.0088 * 2 * Math.asin(clamp(Math.hypot(...start.map((value, index) => value - end[index])) / 2, 0, 1));
}

export function recommendedFlightSeconds(km: number) {
    return clamp(1.6 + .78 * Math.log2(1 + km / 20), 1.6, 10);
}

export function minimumFlightSeconds(km: number) {
    return clamp(.95 + .36 * Math.log2(1 + km / 20), .95, 4.6);
}

const setups = {
    cinematic: { padding: .72, lift: .75, travelLead: .10, travelEnd: .90, cruiseIn: .33, cruiseOut: .57, pitchCap: 28 },
    glide: { padding: .84, lift: .36, travelLead: .06, travelEnd: .92, cruiseIn: .40, cruiseOut: .51, pitchCap: 22 },
    atlas: { padding: .58, lift: 1.15, travelLead: .12, travelEnd: .88, cruiseIn: .30, cruiseOut: .66, pitchCap: 10 },
} as const;

function mercatorY(latitude: number) {
    const radians = clamp(latitude, -85.0511, 85.0511) * Math.PI / 180;
    return .5 - Math.asinh(Math.tan(radians)) / (2 * Math.PI);
}

export function cruiseZoom(from: FlightFrame, to: FlightFrame, view: FlightViewport, profile: FlightProfile) {
    const setup = setups[profile];
    const [midLng, midLat] = greatCirclePoint(from.center, to.center, .5);
    let halfX = 0;
    let halfY = 0;
    let previousLng = from.center[0];
    let unwrapped = previousLng;
    const sweep: [number, number][] = [];
    for (let index = 0; index <= 16; index++) {
        const [lng, lat] = greatCirclePoint(from.center, to.center, index / 16);
        unwrapped += angularDelta(previousLng, lng);
        previousLng = lng;
        sweep.push([unwrapped, lat]);
    }
    // Use the midpoint's unwrapped copy so crossing ±180° never fits the whole world by mistake.
    const middleLng = sweep[8]?.[0] ?? midLng;
    for (const [lng, lat] of sweep) {
        halfX = Math.max(halfX, Math.abs(lng - middleLng) / 360);
        halfY = Math.max(halfY, Math.abs(mercatorY(lat) - mercatorY(midLat)));
    }
    const pitch = Math.min(setup.pitchCap, Math.max(from.pitch, to.pitch)) * Math.PI / 180;
    // Intermediate bearing rotates both axes; use a padded, conservative projection.
    const turn = angularDelta(from.bearing, to.bearing);
    const rotation = Math.max(...Array.from({ length: 9 }, (_, index) =>
        Math.abs(Math.sin((from.bearing + turn * index / 8) * Math.PI / 180))));
    const fit = Math.log2(Math.min(
        Math.max(1, view.width) * setup.padding / (512 * Math.max(1e-9, 2 * (halfX + halfY * rotation))),
        Math.max(1, view.height) * setup.padding * Math.cos(pitch) / (512 * Math.max(1e-9, 2 * (halfY + halfX * rotation))),
    ));
    const km = distanceKm(from.center, to.center);
    const highAltitude = Math.min(from.zoom, to.zoom) - setup.lift * clamp(Math.log2(1 + km / 15) / 4, 0, 1);
    return clamp(Math.min(fit, highAltitude), 0, 22);
}

export function cinematicTravelProgress(profile: FlightProfile, t: number, final = false) {
    const { travelLead, travelEnd } = setups[profile];
    const end = final ? travelEnd - .06 : travelEnd;
    return smootherStep((t - travelLead) / (end - travelLead));
}

export function cinematicFrame(
    from: FlightFrame, to: FlightFrame, t: number, cruise: number, profile: FlightProfile, final: boolean,
): FlightFrame {
    if (t <= 0) return from;
    if (t >= 1) return to;

    const setup = setups[profile];
    const travel = cinematicTravelProgress(profile, t, final);
    const arrive = final ? setup.cruiseOut - .06 : setup.cruiseOut;
    const ascent = smootherStep(t / setup.cruiseIn);
    const descent = smootherStep((t - arrive) / (1 - arrive));
    const rising = 1 - ascent;
    const enRoute = (1 - rising) * (1 - descent);
    const cruisePitch = Math.min(setup.pitchCap, Math.max(from.pitch, to.pitch));
    return {
        center: greatCirclePoint(from.center, to.center, travel),
        zoom: from.zoom * rising + cruise * enRoute + to.zoom * (1 - rising) * descent,
        pitch: from.pitch * rising + cruisePitch * enRoute + to.pitch * (1 - rising) * descent,
        bearing: from.bearing + angularDelta(from.bearing, to.bearing) * smootherStep(t),
    };
}
