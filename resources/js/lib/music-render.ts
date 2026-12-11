import { musicNotes } from '@/data/music';
import type { MusicNote } from '@/data/music';
import type { MusicTrackId } from '@/types/project';

// Synthesizes a code-made track (data/music.ts) into an AudioBuffer with an
// OfflineAudioContext. A 60-second track renders in well under a second.

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function envelope(context: BaseAudioContext, at: number, attack: number, hold: number, release: number, peak: number) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setValueAtTime(peak, at + Math.max(attack, hold));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack, hold) + release);
    return gain;
}

function noise(context: BaseAudioContext) {
    const buffer = context.createBuffer(1, Math.round(context.sampleRate * 0.1), context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1;
    for (let index = 0; index < data.length; index++) {
        seed = (seed * 16807) % 2147483647;
        data[index] = seed / 1073741823.5 - 1;
    }
    return buffer;
}

function play(context: BaseAudioContext, output: AudioNode, note: MusicNote, hiss: AudioBuffer) {
    const { time, duration, voice, velocity } = note;
    if (voice === 'hat') {
        const source = context.createBufferSource();
        source.buffer = hiss;
        const filter = context.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        const gain = envelope(context, time, 0.002, 0.01, 0.05, velocity * 0.25);
        source.connect(filter).connect(gain).connect(output);
        source.start(time);
        source.stop(time + 0.1);
        return;
    }
    if (voice === 'kick') {
        const oscillator = context.createOscillator();
        oscillator.frequency.setValueAtTime(120, time);
        oscillator.frequency.exponentialRampToValueAtTime(45, time + 0.25);
        const gain = envelope(context, time, 0.003, 0.02, 0.25, velocity * 0.8);
        oscillator.connect(gain).connect(output);
        oscillator.start(time);
        oscillator.stop(time + 0.35);
        return;
    }
    const pitch = frequency(note.midi);
    const shape: Record<'pad' | 'bass' | 'lead', OscillatorType> = { pad: 'sawtooth', bass: 'triangle', lead: 'triangle' };
    const detunes = voice === 'pad' ? [-7, 7] : [0];
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = voice === 'pad' ? 900 : voice === 'bass' ? 600 : 3200;
    const gain = voice === 'pad'
        ? envelope(context, time, 0.6, duration - 0.4, 0.8, velocity * 0.05)
        : voice === 'bass'
            ? envelope(context, time, 0.01, duration * 0.6, duration * 0.4, velocity * 0.22)
            : envelope(context, time, 0.005, 0.05, duration, velocity * 0.12);
    filter.connect(gain).connect(output);
    for (const detune of detunes) {
        const oscillator = context.createOscillator();
        oscillator.type = shape[voice];
        oscillator.frequency.value = pitch;
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start(time);
        oscillator.stop(time + duration + 1);
    }
}

export async function renderMusic(track: MusicTrackId, seconds: number, sampleRate = 44_100): Promise<AudioBuffer> {
    const length = Math.max(1, Math.ceil(seconds * sampleRate));
    const context = new OfflineAudioContext(2, length, sampleRate);
    const master = context.createGain();
    master.gain.value = 0.9;
    const compressor = context.createDynamicsCompressor();
    master.connect(compressor).connect(context.destination);
    const hiss = noise(context);
    for (const note of musicNotes(track, seconds)) {
        if (note.time < seconds) play(context, master, note, hiss);
    }
    return context.startRendering();
}

// Uploaded music, kept in this browser like narration.
const databaseName = 'mapcine-music';

function openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => { request.result.createObjectStore('music'); };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    });
}

export async function storeUploadedMusic(blob: Blob) {
    const db = await openDatabase();
    try {
        await new Promise<void>((resolve, reject) => {
            const transaction = db.transaction('music', 'readwrite');
            transaction.objectStore('music').put(blob, 'audio');
            transaction.oncomplete = () => resolve();
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        db.close();
    }
}

export async function readUploadedMusic(): Promise<Blob | undefined> {
    const db = await openDatabase();
    try {
        return await new Promise<Blob | undefined>((resolve, reject) => {
            const transaction = db.transaction('music');
            const request = transaction.objectStore('music').get('audio');
            transaction.oncomplete = () => resolve(request.result instanceof Blob ? request.result : undefined);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        db.close();
    }
}

// The music for a project as an AudioBuffer covering `seconds`, or undefined.
const cache = new Map<string, Promise<AudioBuffer>>();
export function loadMusic(track: MusicTrackId, seconds: number): Promise<AudioBuffer | undefined> {
    const whole = Math.max(1, Math.ceil(seconds));
    if (track === 'upload') {
        return readUploadedMusic().then(async (blob) => {
            if (!blob) return undefined;
            const context = new OfflineAudioContext(2, 1, 44_100);
            return context.decodeAudioData(await blob.arrayBuffer());
        });
    }
    const key = `${track}:${whole}`;
    let rendered = cache.get(key);
    if (!rendered) {
        rendered = renderMusic(track, whole);
        cache.set(key, rendered);
        rendered.catch(() => cache.delete(key));
    }
    return rendered;
}
