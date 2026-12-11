import { clamp, routeBearing, smootherStep } from '@/data/flight-math';
import type { FlightProfile } from '@/data/flight-math';
import type { CameraEasing, CameraKeyframe, Destination, KeyframeChanges } from '@/types/project';

export const cameraLimits = {
    zoom: { min: 0, max: 22, step: 0.1 },
    tilt: { min: 0, max: 70, step: 1 },
    bearing: { min: -180, max: 180, step: 1 },
    holdSeconds: { min: 0, step: 0.1 },
    flightSpeed: { min: 0.5, max: 3, step: 0.1 },
};

export const cameraEasings: Record<CameraEasing, (time: number) => number> = {
    Linear: (time) => time,
    'Ease In': (time) => time ** 2,
    'Ease Out': (time) => 1 - (1 - time) ** 2,
    Smooth: smootherStep,
    Glide: (time) => time * time * (3 - 2 * time),
    Atlas: (time) => smootherStep((time - .08) / .84),
    'Slow Push In': (time) => smootherStep(1 - (1 - clamp(time, 0, 1)) ** 1.65),
    'Fast Dive': (time) => smootherStep(clamp(time, 0, 1) ** 1.85),
};

export function flightProfileForEasing(easing: CameraEasing): FlightProfile | undefined {
    if (easing === 'Smooth') return 'cinematic';
    if (easing === 'Glide') return 'glide';
    if (easing === 'Atlas') return 'atlas';
    if (easing === 'Slow Push In') return 'push';
    if (easing === 'Fast Dive') return 'dive';
    return undefined;
}

export function routeAlignedBearing(destinations: Destination[], index: number, maxDegrees = 18): number {
    if (destinations.length < 2) return 0;
    const currentIndex = clamp(index, 0, destinations.length - 1);
    const from = destinations[currentIndex === 0 ? 0 : currentIndex - 1];
    const to = destinations[currentIndex === 0 ? 1 : currentIndex];
    const bearing = routeBearing([from.lng, from.lat], [to.lng, to.lat]);
    return Math.round(clamp(Math.sin(bearing * Math.PI / 180) * maxDegrees, -maxDegrees, maxDegrees)) || 0;
}

export function createKeyframe({ id, zoom }: Destination): CameraKeyframe {
    return { destinationId: id, zoom, tilt: 0, bearing: 0, holdSeconds: 0.8, holdMotion: 'none', flightSpeed: 1, easing: 'Smooth' };
}

function wrapBearing(bearing: number) {
    return (((bearing + 180) % 360) + 360) % 360 - 180;
}

type PresetDefinition = {
    id: string;
    name: string;
    earthZoomOpening: boolean;
    frame: (progress: number, index: number, destination: Destination, destinations: Destination[]) => KeyframeChanges;
};

export const cameraPresets = [
    {
        id: 'globe-to-street',
        name: 'Globe to Street',
        earthZoomOpening: true,
        frame: (progress, index, destination, destinations) => ({
            zoom: clamp(destination.zoom + 0.4 * progress, 6, 16),
            tilt: Math.round(28 + 18 * progress),
            bearing: routeAlignedBearing(destinations, index, 14),
            holdSeconds: 1.8,
            holdMotion: 'push',
            easing: 'Smooth',
        }),
    },
    {
        id: 'slow-push-in',
        name: 'Slow Push In',
        earthZoomOpening: false,
        frame: (progress, _index, destination) => ({
            zoom: clamp(destination.zoom + 0.6 * progress, 5, 16),
            tilt: 22,
            flightSpeed: 0.85,
            holdSeconds: 1.8,
            holdMotion: 'push',
            easing: 'Slow Push In',
        }),
    },
    {
        id: 'fast-dive',
        name: 'Fast Dive',
        earthZoomOpening: false,
        frame: (progress, _index, destination) => ({
            zoom: clamp(destination.zoom + 0.5, 6, 17),
            tilt: Math.round(44 + 12 * progress),
            flightSpeed: 1.45,
            holdSeconds: 1.3,
            holdMotion: 'orbit',
            easing: 'Fast Dive',
        }),
    },
    {
        id: 'orbit',
        name: 'Orbit',
        earthZoomOpening: false,
        frame: (_, index, destination) => ({
            zoom: clamp(destination.zoom, 6, 16),
            tilt: 46,
            bearing: wrapBearing(-24 + 28 * index),
            holdSeconds: 2.0,
            holdMotion: 'orbit',
            easing: 'Glide',
        }),
    },
    {
        id: 'flyover',
        name: 'Flyover',
        earthZoomOpening: false,
        frame: (progress, index, destination, destinations) => ({
            zoom: clamp(destination.zoom + 0.3 * progress, 5, 16),
            tilt: 44,
            bearing: routeAlignedBearing(destinations, index, 16),
            flightSpeed: 1.15,
            holdSeconds: 1.6,
            holdMotion: 'float',
            easing: 'Smooth',
        }),
    },
    {
        id: 'pan-across',
        name: 'Pan Across',
        earthZoomOpening: false,
        frame: (progress, _index, destination) => ({
            zoom: clamp(destination.zoom, 4, 15),
            tilt: 14,
            bearing: Math.round(-16 + 32 * progress),
            holdSeconds: 1.7,
            holdMotion: 'float',
            easing: 'Atlas',
        }),
    },
] as const satisfies readonly PresetDefinition[];

export type CameraPresetId = (typeof cameraPresets)[number]['id'];

export function presetKeyframes(preset: PresetDefinition, destinations: Destination[], existing?: Record<string, CameraKeyframe>) {
    return Object.fromEntries<CameraKeyframe>(destinations.map((destination, index) => {
        const progress = destinations.length === 1 ? 0 : index / (destinations.length - 1);
        const frame = preset.frame(progress, index, destination, destinations);
        const holdMotion = existing ? (existing[destination.id]?.holdMotion ?? 'none') : (frame.holdMotion ?? 'none');
        return [destination.id, { ...createKeyframe(destination), ...frame, holdMotion }];
    }));
}
