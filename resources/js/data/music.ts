import type { MusicSettings, MusicTrackId } from '@/types/project';

// Background music made by code in the browser, so there is no audio file
// and no licence to track. Each track is a short chord loop with a bass line,
// a simple melody, and soft percussion, generated the same way every time
// from a fixed seed. lib/music-render.ts turns these notes into sound.

export type MusicVoice = 'pad' | 'bass' | 'lead' | 'hat' | 'kick';
export type MusicNote = { time: number; duration: number; midi: number; voice: MusicVoice; velocity: number };

type TrackDefinition = {
    id: Exclude<MusicTrackId, 'upload'>;
    label: string;
    mood: string;
    tempo: number;
    root: number;
    // Chords as scale degrees (0-based) in a major or minor scale, one per bar.
    chords: number[];
    minor: boolean;
    lead: number; // 0 to 1: how busy the melody is
    drums: 'none' | 'soft' | 'steady';
};

export const musicTracks: TrackDefinition[] = [
    { id: 'journey', label: 'Journey', mood: 'Warm and hopeful, for travel stories', tempo: 96, root: 57, chords: [0, 4, 5, 3], minor: false, lead: 0.5, drums: 'soft' },
    { id: 'calm', label: 'Calm', mood: 'Slow and gentle, for scenic places', tempo: 72, root: 60, chords: [0, 5, 3, 4], minor: false, lead: 0.25, drums: 'none' },
    { id: 'upbeat', label: 'Upbeat', mood: 'Bright and quick, for short social videos', tempo: 118, root: 62, chords: [0, 3, 4, 4], minor: false, lead: 0.7, drums: 'steady' },
    { id: 'news', label: 'Newsroom', mood: 'Steady and serious, for explainers', tempo: 100, root: 55, chords: [0, 5, 3, 6], minor: true, lead: 0.2, drums: 'steady' },
    { id: 'ambient', label: 'Ambient', mood: 'Airy pads, stays out of the way of a voice', tempo: 64, root: 52, chords: [0, 3, 5, 4], minor: true, lead: 0.1, drums: 'none' },
];

export function musicTrack(id: MusicTrackId | undefined) {
    return musicTracks.find((track) => track.id === id);
}

const major = [0, 2, 4, 5, 7, 9, 11];
const minor = [0, 2, 3, 5, 7, 8, 10];

// mulberry32: a small seeded random number generator.
function random(seed: number) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

function degree(scale: number[], root: number, step: number) {
    const octave = Math.floor(step / 7);
    return root + scale[((step % 7) + 7) % 7] + 12 * octave;
}

// Every note of a track, from 0 to `seconds` (rounded up to whole bars).
export function musicNotes(id: MusicTrackId, seconds: number): MusicNote[] {
    const track = musicTrack(id);
    if (!track || seconds <= 0) return [];
    const scale = track.minor ? minor : major;
    const beat = 60 / track.tempo;
    const bar = beat * 4;
    const bars = Math.ceil(seconds / bar);
    const next = random(track.tempo * 1000 + track.root);
    const notes: MusicNote[] = [];
    for (let index = 0; index < bars; index++) {
        const start = index * bar;
        const chord = track.chords[index % track.chords.length];
        for (const step of [0, 2, 4]) {
            notes.push({ time: start, duration: bar, midi: degree(scale, track.root, chord + step), voice: 'pad', velocity: 0.5 });
        }
        for (let beatIndex = 0; beatIndex < 4; beatIndex += 2) {
            notes.push({ time: start + beatIndex * beat, duration: beat * 1.8, midi: degree(scale, track.root - 24, chord), voice: 'bass', velocity: 0.7 });
        }
        for (let eighth = 0; eighth < 8; eighth++) {
            if (next() < track.lead * (eighth % 2 === 0 ? 1 : 0.5)) {
                const step = chord + [0, 2, 4, 7][Math.floor(next() * 4)];
                notes.push({ time: start + eighth * beat / 2, duration: beat * 0.9, midi: degree(scale, track.root + 12, step), voice: 'lead', velocity: 0.35 + next() * 0.2 });
            }
            if (track.drums !== 'none' && (track.drums === 'steady' || eighth % 2 === 1)) {
                notes.push({ time: start + eighth * beat / 2, duration: 0.05, midi: 0, voice: 'hat', velocity: eighth % 2 ? 0.25 : 0.15 });
            }
        }
        if (track.drums === 'steady') {
            for (const beatIndex of [0, 2]) notes.push({ time: start + beatIndex * beat, duration: 0.3, midi: 0, voice: 'kick', velocity: 0.6 });
        }
    }
    return notes.filter((note) => note.time < bars * bar);
}

export type DuckWindow = { start: number; end: number };

// Where the narration is speaking, from its waveform peaks (one value per
// bucket, 0 to 1). Short pauses are bridged so the music does not pump.
export function duckWindows(peaks: ArrayLike<number>, duration: number, threshold = 0.08, padding = 0.35): DuckWindow[] {
    if (!peaks.length || duration <= 0) return [];
    const bucket = duration / peaks.length;
    const windows: DuckWindow[] = [];
    for (let index = 0; index < peaks.length; index++) {
        if (peaks[index] < threshold) continue;
        const start = Math.max(0, index * bucket - padding);
        const end = Math.min(duration, (index + 1) * bucket + padding);
        const last = windows.at(-1);
        if (last && start <= last.end) last.end = Math.max(last.end, end);
        else windows.push({ start, end });
    }
    return windows;
}

export const duckLevel = 0.3;
const duckRamp = 0.25;

// Music volume at `time`: the chosen volume, faded in at the start and out
// at the end, and dipped while the narration speaks.
export function musicGainAt(time: number, total: number, settings: MusicSettings, ducks: DuckWindow[] = []) {
    if (time < 0 || time > total) return 0;
    const fade = Math.max(0, settings.fadeSeconds);
    const fadeIn = fade ? Math.min(1, time / fade) : 1;
    const fadeOut = fade ? Math.min(1, (total - time) / fade) : 1;
    let duck = 1;
    if (settings.duck) {
        for (const { start, end } of ducks) {
            const into = Math.min((time - (start - duckRamp)) / duckRamp, ((end + duckRamp) - time) / duckRamp);
            if (into > 0) duck = Math.min(duck, 1 - (1 - duckLevel) * Math.min(1, into));
        }
    }
    return Math.max(0, Math.min(1, settings.volume)) * Math.max(0, Math.min(fadeIn, fadeOut)) * duck;
}

// The gain curve as samples, for Web Audio's setValueCurveAtTime.
export function musicGainCurve(from: number, total: number, settings: MusicSettings, ducks: DuckWindow[], rate = 20) {
    const count = Math.max(2, Math.ceil((total - from) * rate) + 1);
    const curve = new Float32Array(count);
    for (let index = 0; index < count; index++) curve[index] = musicGainAt(from + index / rate, total, settings, ducks);
    return curve;
}
