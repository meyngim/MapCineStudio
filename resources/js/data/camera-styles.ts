import type { CameraPresetId } from '@/data/camera-presets';
import type { TripCameraPresetId } from '@/data/trip-pacing';
import type { HoldMotion } from '@/types/project';

// The camera styles a beginner picks from, as big visual cards. Each one maps
// onto an existing engine preset; `motion` picks the 2-second animated
// preview drawn in CSS (studio-scenes.css), so no video files are needed.
// "trip" styles also retime the whole video; "shot" styles only reframe it.
export type CameraStyleMotion = 'lift' | 'glide' | 'atlas' | 'globe' | 'push' | 'dive' | 'orbit' | 'flyover' | 'pan';

export type CameraStyle =
    | { kind: 'trip'; id: TripCameraPresetId; name: string; hint: string; motion: CameraStyleMotion }
    | { kind: 'shot'; id: CameraPresetId; name: string; hint: string; motion: CameraStyleMotion };

export const cameraStyles: CameraStyle[] = [
    { kind: 'trip', id: 'cinematic-flight', name: 'Cinematic flight', hint: 'Rises, crosses the map, settles on each place.', motion: 'lift' },
    { kind: 'trip', id: 'gentle-glide', name: 'Gentle glide', hint: 'Slower and closer. Calm travel stories.', motion: 'glide' },
    { kind: 'trip', id: 'wide-atlas', name: 'Wide atlas', hint: 'Wide and flat. Good for news and explainers.', motion: 'atlas' },
    { kind: 'shot', id: 'globe-to-street', name: 'Globe to street', hint: 'Starts from space and dives down to street level.', motion: 'globe' },
    { kind: 'shot', id: 'slow-push-in', name: 'Slow push in', hint: 'Moves slowly closer at every place.', motion: 'push' },
    { kind: 'shot', id: 'fast-dive', name: 'Fast dive', hint: 'Quick, steep moves. High energy.', motion: 'dive' },
    { kind: 'shot', id: 'orbit', name: 'Orbit', hint: 'Turns around each place as it arrives.', motion: 'orbit' },
    { kind: 'shot', id: 'flyover', name: 'Flyover', hint: 'Tilted, like looking out of a plane window.', motion: 'flyover' },
    { kind: 'shot', id: 'pan-across', name: 'Pan across', hint: 'Flat map that slides from side to side.', motion: 'pan' },
];

// Movement while the camera stays at one place, in plain words.
export const stayMotions: { id: HoldMotion; name: string; motion: CameraStyleMotion | 'still' }[] = [
    { id: 'none', name: 'Still', motion: 'still' },
    { id: 'float', name: 'Float', motion: 'glide' },
    { id: 'push', name: 'Push in', motion: 'push' },
    { id: 'orbit', name: 'Circle', motion: 'orbit' },
];
