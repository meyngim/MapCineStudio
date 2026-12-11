import { smootherStep } from '@/data/flight-math';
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
    'Slow Push In': (time) => 1 - (1 - time) ** 4 * (1 + 4 * time),
    'Fast Dive': (time) => time ** 3,
};

export function createKeyframe({ id, zoom }: Destination): CameraKeyframe {
    return { destinationId: id, zoom, tilt: 0, bearing: 0, holdSeconds: 0.8, holdMotion: 'none', flightSpeed: 1, easing: 'Smooth' };
}

function wrapBearing(bearing: number) {
    return ((bearing + 180) % 360) - 180;
}

type PresetDefinition = {
    id: string;
    name: string;
    earthZoomOpening: boolean;
    frame: (progress: number, index: number) => KeyframeChanges;
};

export const cameraPresets = [
    {
        id: 'globe-to-street',
        name: 'Globe to Street',
        earthZoomOpening: true,
        frame: (progress) => ({ zoom: 14 + 2 * progress, tilt: 60 * progress, easing: 'Smooth' }),
    },
    {
        id: 'slow-push-in',
        name: 'Slow Push In',
        earthZoomOpening: false,
        frame: (progress) => ({ zoom: 10 + 3 * progress, tilt: 20, flightSpeed: 0.65, holdSeconds: 1, easing: 'Slow Push In' }),
    },
    {
        id: 'fast-dive',
        name: 'Fast Dive',
        earthZoomOpening: false,
        frame: (progress) => ({ zoom: 15, tilt: 60 + 10 * progress, flightSpeed: 2.5, holdSeconds: 0.4, easing: 'Fast Dive' }),
    },
    {
        id: 'orbit',
        name: 'Orbit',
        earthZoomOpening: false,
        frame: (_, index) => ({ zoom: 12, tilt: 45, bearing: wrapBearing(90 * index), easing: 'Ease In' }),
    },
    {
        id: 'flyover',
        name: 'Flyover',
        earthZoomOpening: false,
        frame: (progress) => ({ zoom: 8 + progress, tilt: 45, flightSpeed: 1.8, holdSeconds: 0.4, easing: 'Ease Out' }),
    },
    {
        id: 'pan-across',
        name: 'Pan Across',
        earthZoomOpening: false,
        frame: (progress) => ({ zoom: 10, tilt: 0, bearing: -55 + 110 * progress, easing: 'Linear' }),
    },
] as const satisfies readonly PresetDefinition[];

export type CameraPresetId = (typeof cameraPresets)[number]['id'];

export function presetKeyframes(preset: PresetDefinition, destinations: Destination[], existing?: Record<string, CameraKeyframe>) {
    return Object.fromEntries<CameraKeyframe>(destinations.map((destination, index) => {
        const progress = destinations.length === 1 ? 0 : index / (destinations.length - 1);
        return [destination.id, { ...createKeyframe(destination), holdMotion: existing?.[destination.id]?.holdMotion ?? 'none', ...preset.frame(progress, index) }];
    }));
}
