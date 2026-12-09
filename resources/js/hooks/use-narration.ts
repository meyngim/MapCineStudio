import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { NarrationMetadata } from '@/types/project';

export const narrationLimitMB = 100;
export const narrationAccept = '.mp3,.wav,.m4a,.ogg';

type StoredNarration = { blob: Blob; metadata: NarrationMetadata };

function openNarrationDatabase(name: string): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => { request.result.createObjectStore('narration'); };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Narration storage is blocked'));
        request.onsuccess = () => {
            request.result.onversionchange = () => request.result.close();
            resolve(request.result);
        };
    });
}

function readNarration(db: IDBDatabase): Promise<StoredNarration | undefined> {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('narration');
        const store = transaction.objectStore('narration');
        const blob = store.get('audio');
        const metadata = store.get('metadata');
        transaction.oncomplete = () => resolve(blob.result && metadata.result ? { blob: blob.result, metadata: metadata.result } : undefined);
        transaction.onabort = () => reject(transaction.error);
    });
}

function writeNarration(db: IDBDatabase, metadata: NarrationMetadata, blob?: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('narration', 'readwrite');
        const store = transaction.objectStore('narration');
        if (blob) store.put(blob, 'audio');
        store.put(metadata, 'metadata');
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
    });
}

async function decodeNarration(blob: Blob) {
    const context = new AudioContext();
    try {
        const audio = await context.decodeAudioData(await blob.arrayBuffer());
        const peaks = new Float32Array(Math.min(1800, audio.length));
        for (let channel = 0; channel < audio.numberOfChannels; channel++) {
            const samples = audio.getChannelData(channel);
            for (let index = 0; index < peaks.length; index++) {
                const start = Math.floor(index * samples.length / peaks.length);
                const end = Math.floor((index + 1) * samples.length / peaks.length);
                for (let sample = start; sample < end; sample++) {
                    peaks[index] = Math.max(peaks[index], Math.abs(samples[sample]));
                }
            }
        }
        return { duration: audio.duration, peaks };
    } finally {
        await context.close();
    }
}

type AudioAsset = {
    audio: HTMLAudioElement;
    url: string;
    blob: Blob;
    metadata: NarrationMetadata;
    persisted: boolean;
    playRequested: boolean;
};

function dispose(asset: AudioAsset | undefined) {
    if (!asset) return;
    asset.audio.pause();
    asset.audio.removeAttribute('src');
    asset.audio.load();
    URL.revokeObjectURL(asset.url);
}

export function useNarration(
    onMetadata: (metadata: NarrationMetadata) => void,
    onFile: ((file: File) => void) | undefined,
    databaseName: string,
    options?: { transient?: boolean; restoreKey?: number; canPersist?: () => boolean; canRestore?: (metadata: NarrationMetadata) => boolean },
) {
    const transient = options?.transient ?? false;
    const [peaks, setPeaks] = useState<Float32Array>();
    const [loading, setLoading] = useState(false);
    const [sessionOnly, setSessionOnly] = useState(false);
    const [error, setError] = useState('');
    const asset = useRef<AudioAsset | undefined>(undefined);
    const database = useRef<Promise<IDBDatabase> | undefined>(undefined);
    const pendingWrite = useRef(Promise.resolve());
    const uploadId = useRef(0);
    const transport = useRef({ time: 0, playing: false });

    function sync(time: number, playing: boolean, seek = false) {
        transport.current = { time, playing };
        const current = asset.current;
        if (!current) return;

        const { audio, metadata } = current;
        const target = Math.min(time, metadata.duration, Number.isFinite(audio.duration) ? audio.duration : Infinity);
        const shouldPlay = playing && time < Math.min(metadata.duration, Number.isFinite(audio.duration) ? audio.duration : Infinity);
        if (!shouldPlay) {
            if (current.playRequested) audio.pause();
            current.playRequested = false;
        }
        if (seek || (shouldPlay && !current.playRequested) || Math.abs(audio.currentTime - target) > 0.15) {
            audio.currentTime = target;
        }
        if (shouldPlay && !current.playRequested) {
            current.playRequested = true;
            void audio.play().catch((cause: DOMException) => {
                if (asset.current === current && current.playRequested && cause.name !== 'AbortError') {
                    setError('Narration could not play. Pause and press Play again.');
                }
            });
        }
    }

    function install(blob: Blob, metadata: NarrationMetadata, waveform: Float32Array, persisted = false) {
        dispose(asset.current);
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const current = { audio, url, blob, metadata, persisted, playRequested: false };
        asset.current = current;
        setPeaks(waveform);
        onMetadata(metadata);
        sync(transport.current.time, transport.current.playing, true);
        return current;
    }

    const restore = useEffectEvent(async (db: IDBDatabase, signal: AbortSignal) => {
        const id = uploadId.current;
        const stored = await readNarration(db);
        if (!stored || signal.aborted || asset.current || id !== uploadId.current || options?.canRestore?.(stored.metadata) === false) return;
        const { peaks: waveform } = await decodeNarration(stored.blob);
        if (!signal.aborted && !asset.current && id === uploadId.current && options?.canRestore?.(stored.metadata) !== false) {
            install(stored.blob, stored.metadata, waveform, true);
        }
    });

    useEffect(() => {
        if (transient) return;
        const connection = openNarrationDatabase(databaseName);
        database.current = connection;
        void connection.catch(() => { if (database.current === connection) setSessionOnly(true); });

        return () => {
            database.current = undefined;
            uploadId.current++;
            dispose(asset.current);
            asset.current = undefined;
            void connection.then((db) => db.close()).catch(() => {});
        };
    }, [databaseName, transient]);

    const restoreKey = options?.restoreKey ?? 0;
    useEffect(() => {
        const connection = database.current;
        if (transient || !restoreKey || !connection) return;
        const controller = new AbortController();
        void connection.then((db) => {
            if (!controller.signal.aborted) return restore(db, controller.signal);
        }).catch(() => {/* A recording can still be uploaded for this session. */});
        return () => controller.abort();
    }, [databaseName, restoreKey, transient]);

    function save(current: AudioAsset) {
        if (transient || options?.canPersist?.() === false) return;
        pendingWrite.current = pendingWrite.current.then(async () => {
            if (asset.current !== current) return;
            try {
                const db = await database.current;
                if (!db) throw new Error('Narration storage is unavailable');
                await writeNarration(db, current.metadata, current.persisted ? undefined : current.blob);
                current.persisted = true;
                if (asset.current === current) setSessionOnly(false);
            } catch {
                if (asset.current === current) setSessionOnly(true);
            }
        });
    }

    async function upload(file: File) {
        const id = ++uploadId.current;
        if (file.size > narrationLimitMB * 1_000_000 || !/\.(mp3|wav|m4a|ogg)$/i.test(file.name)) {
            setError('Choose an MP3, WAV, M4A, or OGG file up to 100 MB.');
            setLoading(false);
            return;
        }

        setLoading(true);
        setError('');
        try {
            const { duration, peaks: waveform } = await decodeNarration(file);
            if (id !== uploadId.current) return;
            const metadata = { filename: file.name, duration, markers: [] };
            save(install(file, metadata, waveform));
            onFile?.(file);
        } catch {
            if (id === uploadId.current) setError('This audio file could not be decoded by your browser.');
        } finally {
            if (id === uploadId.current) setLoading(false);
        }
    }

    function addMarker(time: number) {
        const current = asset.current;
        if (!current) return;
        const { markers } = current.metadata;
        const marker = { time, label: `Marker ${markers.length + 1}` };
        const metadata = { ...current.metadata, markers: [...markers, marker] };
        current.metadata = metadata;
        onMetadata(metadata);
        save(current);
    }

    // Fetches a narration file stored in the cloud (signed-in users) and
    // installs it for playback without overwriting a browser draft’s recording.
    async function loadRemote(url: string, metadata: NarrationMetadata) {
        const id = ++uploadId.current;
        setLoading(true);
        setError('');
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error('The narration could not be fetched.');
            const blob = await response.blob();
            if (id !== uploadId.current) return false;
            const { peaks: waveform } = await decodeNarration(blob);
            if (id !== uploadId.current) return false;
            install(blob, metadata, waveform);
            return true;
        } catch {
            if (id === uploadId.current) setError('The saved narration could not be loaded.');
            return false;
        } finally {
            if (id === uploadId.current) setLoading(false);
        }
    }

    // The loaded audio file, for export: the blob comes from the fresh
    // upload, the IndexedDB restore, or the cloud fetch alike.
    function getAudioBlob() {
        return asset.current?.blob;
    }

    // Drops the loaded narration (e.g. when a project without one is opened).
    function clear() {
        uploadId.current++;
        dispose(asset.current);
        asset.current = undefined;
        setPeaks(undefined);
        setLoading(false);
        setSessionOnly(false);
        setError('');
    }

    return { peaks, loading, sessionOnly, error, upload, sync, addMarker, loadRemote, clear, getAudioBlob };
}
