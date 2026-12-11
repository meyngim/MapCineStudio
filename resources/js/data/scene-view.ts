import { cameraLimits } from '@/data/camera-presets';
import { angularDelta, clamp } from '@/data/flight-math';
import type { Coordinate } from '@/data/routes';
import type { CameraKeyframe, Destination, KeyframeChanges } from '@/types/project';

// A scene is one place, one camera view, and some time. These helpers turn a
// live map view into a scene's camera ("Use this view") and tell whether the
// map has been moved away from a scene (the "Update scene" prompt). No React
// and no map: the unit tests import this file directly.

export type CameraView = {
    center: Coordinate;
    zoom: number;
    pitch: number;
    bearing: number;
};

// The view a scene's camera holds while it stays at the place.
export function sceneView(destination: Pick<Destination, 'lng' | 'lat'>, keyframe: Pick<CameraKeyframe, 'zoom' | 'tilt' | 'bearing' | 'center'>): CameraView {
    return {
        center: keyframe.center ?? [destination.lng, destination.lat],
        zoom: keyframe.zoom,
        pitch: keyframe.tilt,
        bearing: keyframe.bearing,
    };
}

// Degrees of longitude covered by one screen pixel at this zoom (512 px tiles).
function degreesPerPixel(zoom: number) {
    return 360 / (512 * 2 ** zoom);
}

function wrapBearing(bearing: number) {
    const wrapped = ((bearing + 180) % 360 + 360) % 360 - 180;
    return wrapped === -180 ? 180 : wrapped;
}

// Rounds to a number of decimals without float noise (103.9, not 103.89999999999999).
const roundTo = (value: number, decimals: number) => Number(value.toFixed(decimals));

// The keyframe changes that make a scene show exactly this view. The camera
// centre is only stored when it is visibly away from the place (more than two
// pixels), so a scene that looks straight at its place keeps no centre.
export function viewToKeyframe(destination: Pick<Destination, 'lng' | 'lat'>, view: CameraView): KeyframeChanges {
    const zoom = clamp(roundTo(view.zoom, 2), cameraLimits.zoom.min, cameraLimits.zoom.max);
    const tilt = clamp(Math.round(view.pitch), cameraLimits.tilt.min, cameraLimits.tilt.max);
    const bearing = wrapBearing(Math.round(view.bearing));
    // Store the centre on the same side of the date line as the place, so the
    // camera never flies the long way round the globe to reach it.
    const lng = destination.lng + angularDelta(destination.lng, view.center[0]);
    const lat = clamp(view.center[1], -85, 85);
    const tolerance = 2 * degreesPerPixel(zoom);
    const atPlace = Math.abs(lng - destination.lng) <= tolerance && Math.abs(lat - destination.lat) <= tolerance;
    return {
        zoom, tilt, bearing,
        center: atPlace ? undefined : [roundTo(lng, 6), roundTo(lat, 6)],
    };
}

// True when two views look visibly different: more than a few pixels of pan,
// a twentieth of a zoom step, or a degree of tilt or rotation.
export function viewsDiffer(a: CameraView, b: CameraView) {
    const tolerance = 3 * degreesPerPixel(Math.max(a.zoom, b.zoom));
    return Math.abs(a.zoom - b.zoom) > 0.05
        || Math.abs(a.pitch - b.pitch) > 1
        || Math.abs(angularDelta(a.bearing, b.bearing)) > 1
        || Math.abs(angularDelta(a.center[0], b.center[0])) > tolerance
        || Math.abs(a.center[1] - b.center[1]) > tolerance;
}

// A copy of a keyframe that looks straight at its place again.
export function withoutCenter<T extends { center?: unknown }>(keyframe: T): Omit<T, 'center'> {
    const copy = { ...keyframe };
    delete copy.center;
    return copy;
}

// A short, stable key for a view, so a cached thumbnail is dropped as soon as
// the scene's camera changes.
export function viewKey(view: CameraView) {
    return [view.center[0].toFixed(5), view.center[1].toFixed(5), view.zoom.toFixed(2), Math.round(view.pitch), Math.round(view.bearing)].join('|');
}

// Plain-language name for how close a camera is, used on scene cards.
export function closenessLabel(zoom: number) {
    if (zoom < 3.5) return 'World';
    if (zoom < 6) return 'Country';
    if (zoom < 9) return 'Region';
    if (zoom < 12.5) return 'City';
    if (zoom < 15.5) return 'Streets';
    return 'Close-up';
}
