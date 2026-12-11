import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { flushSync } from 'react-dom';
import { frameCount, frameTime, keyFrameSeconds, posterTime, timeLeft, videoCodecs } from '@/data/export-plan';
import { musicGainCurve } from '@/data/music';
import { cardWindows } from '@/data/story-paint';
import { cameraAtTime } from '@/data/timeline';
import { createCompositor, videoBitrate } from './export-recorder';
import type { ExportProjectArgs, ExportResult } from './export-recorder';

// Frame-by-frame export (V6). For every frame the playhead and camera are set
// to that exact moment, the map draws once every tile is in, the picture is
// composited, and WebCodecs encodes it. Nothing depends on real-time
// playback, so no frame can drop and a slow machine only takes longer.
// Narration and music are mixed offline and encoded to AAC; mp4-muxer
// writes the MP4 file.

const sampleRate = 48_000;

export type FrameExportArgs = ExportProjectArgs & {
    // Sets the studio's playhead (story layers, routes, highlights follow it).
    setTime: (seconds: number) => void;
    onStage?: (stage: 'preparing' | 'tiles' | 'frames' | 'finishing', detail?: { done: number; count: number; secondsLeft?: number }) => void;
};

export type FrameExportResult = ExportResult & { poster?: Blob; missingTiles: number };

async function pickVideoConfig(width: number, height: number, frameRate: number, bitrate: number) {
    if (typeof VideoEncoder === 'undefined') return undefined;
    for (const codec of videoCodecs) {
        const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: frameRate, avc: { format: 'avc' }, latencyMode: 'quality' };
        try {
            if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
        } catch { /* try the next one */ }
    }
    return undefined;
}

const audioConfig: AudioEncoderConfig = { codec: 'mp4a.40.2', sampleRate, numberOfChannels: 2, bitrate: 128_000 };

async function aacSupported() {
    if (typeof AudioEncoder === 'undefined') return false;
    try {
        return !!(await AudioEncoder.isConfigSupported(audioConfig)).supported;
    } catch {
        return false;
    }
}

// Whether this browser can export frame by frame; otherwise the studio
// falls back to real-time recording.
export async function canExportFrames(dimensions: { width: number; height: number }, frameRate: number, withAudio: boolean) {
    if (typeof VideoFrame === 'undefined') return false;
    const video = await pickVideoConfig(dimensions.width, dimensions.height, frameRate, 8_000_000);
    return !!video && (!withAudio || await aacSupported());
}

// Narration and music mixed into one stereo track as long as the video.
async function mixAudio(total: number, narrationBlob: Blob | undefined, music: ExportProjectArgs['music']) {
    if (!narrationBlob && !music) return undefined;
    const context = new OfflineAudioContext(2, Math.max(1, Math.ceil(total * sampleRate)), sampleRate);
    if (narrationBlob) {
        let buffer: AudioBuffer;
        try {
            buffer = await context.decodeAudioData(await narrationBlob.arrayBuffer());
        } catch {
            throw new Error('The narration could not be decoded, so the export was stopped. Remove the narration or try another audio file.');
        }
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.start(0);
    }
    if (music) {
        const source = context.createBufferSource();
        source.buffer = music.buffer;
        source.loop = music.settings.track === 'upload';
        const gain = context.createGain();
        const curve = musicGainCurve(0, total, music.settings, music.ducks);
        gain.gain.setValueCurveAtTime(curve, 0, Math.max(0.05, (curve.length - 1) / 20));
        source.connect(gain).connect(context.destination);
        source.start(0);
    }
    return context.startRendering();
}

function encodeAudio(buffer: AudioBuffer, muxer: Muxer<ArrayBufferTarget>) {
    return new Promise<void>((resolve, reject) => {
        const encoder = new AudioEncoder({
            output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
            error: (error) => reject(error),
        });
        encoder.configure(audioConfig);
        const block = 4800;
        const left = buffer.getChannelData(0);
        const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
        for (let start = 0; start < buffer.length; start += block) {
            const frames = Math.min(block, buffer.length - start);
            const data = new Float32Array(frames * 2);
            data.set(left.subarray(start, start + frames), 0);
            data.set(right.subarray(start, start + frames), frames);
            const audio = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: frames, numberOfChannels: 2, timestamp: Math.round(start / sampleRate * 1e6), data });
            encoder.encode(audio);
            audio.close();
        }
        encoder.flush().then(() => { encoder.close(); resolve(); }, reject);
    });
}

const aborted = () => new DOMException('Export cancelled.', 'AbortError');

// Yields to the browser for one task (no 4 ms timer clamp).
function nextTask() {
    return new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => {
            channel.port1.close();
            resolve();
        };
        channel.port2.postMessage(null);
    });
}

export async function exportFrames(args: FrameExportArgs): Promise<FrameExportResult> {
    const { camera, trip, timeline, composition, dimensions, narrationBlob, music, options, signal, onProgress, onStage, setTime } = args;
    const total = timeline.total;
    if (!total || total <= 0) throw new Error('Add a destination before exporting — there is nothing to record yet.');
    const fps = options.frameRate;
    onStage?.('preparing');
    const video = await pickVideoConfig(dimensions.width, dimensions.height, fps, videoBitrate(options.quality, options.faster));
    if (!video) throw new Error('This browser cannot encode MP4 video frame by frame.');
    const compositor = await createCompositor({ ...args, hideWatermark: options.hideWatermark, readPixels: true });
    const audio = await mixAudio(total, narrationBlob, music);
    if (signal?.aborted) throw aborted();

    const muxer = new Muxer({
        target: new ArrayBufferTarget(),
        video: { codec: 'avc', width: dimensions.width, height: dimensions.height, frameRate: fps },
        ...(audio ? { audio: { codec: 'aac' as const, sampleRate, numberOfChannels: 2 } } : {}),
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
    });
    let encoderError: unknown;
    const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (error) => { encoderError = error; },
    });
    encoder.configure(video);

    const restoreRatio = camera.prepareExport(Math.max(dimensions.width / composition.width, dimensions.height / composition.height));
    let missingTiles = 0;
    let poster: Blob | undefined;
    const posterAt = posterTime(total, cardWindows(trip.story ?? { transition: 'none', transitionColor: '', font: 'inter', accent: '' }, total).title?.end);
    try {
        // Warm the tile cache: visit every scene once before recording.
        for (const [index, stop] of timeline.stops.entries()) {
            if (signal?.aborted) throw aborted();
            onStage?.('tiles', { done: index, count: timeline.stops.length });
            const frame = cameraAtTime(trip, stop.hold.start, timeline);
            if (frame) camera.seek(frame);
            await camera.renderWhenReady(10_000);
        }

        const count = frameCount(total, fps);
        const posterIndex = Math.round(posterAt * fps);
        const started = performance.now();
        for (let index = 0; index < count; index++) {
            if (signal?.aborted) throw aborted();
            if (encoderError) throw encoderError;
            const time = frameTime(index, fps, total);
            // flushSync commits the playhead (and the map layers that follow
            // it) before the camera moves and the map draws.
            flushSync(() => setTime(time));
            const frame = cameraAtTime(trip, time, timeline);
            if (frame) camera.seek(frame);
            if (!await camera.renderWhenReady(10_000)) missingTiles++;
            compositor.draw(time);
            // From pixel data, not from the canvas: a canvas-backed frame can
            // stall the encoder in Chrome when the GPU is emulated.
            const picture = new VideoFrame(compositor.pixels(), {
                format: 'RGBA', codedWidth: dimensions.width, codedHeight: dimensions.height,
                timestamp: Math.round(index * 1e6 / fps), duration: Math.round(1e6 / fps),
            });
            encoder.encode(picture, { keyFrame: index % (fps * keyFrameSeconds) === 0 });
            picture.close();
            if (index === posterIndex) {
                poster = await new Promise<Blob | undefined>((resolve) => compositor.offscreen.toBlob((blob) => resolve(blob ?? undefined), 'image/jpeg', 0.9));
            }
            // Keep memory flat: wait while the encoder has many frames queued.
            while (encoder.encodeQueueSize > 6) await new Promise((resolve) => setTimeout(resolve, 2));
            // Every few frames: show progress and let the page handle input
            // (Cancel), without paying for a re-render on every frame.
            if (index % 5 === 0 || index === count - 1) {
                onProgress?.(time, total);
                onStage?.('frames', { done: index + 1, count, secondsLeft: timeLeft(index + 1, count, performance.now() - started) });
                await nextTask();
            }
        }
        onStage?.('finishing');
        await encoder.flush();
        if (encoderError) throw encoderError;
        if (audio) await encodeAudio(audio, muxer);
        muxer.finalize();
    } finally {
        restoreRatio();
        if (encoder.state !== 'closed') encoder.close();
    }
    return {
        blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }),
        extension: 'mp4',
        width: dimensions.width,
        height: dimensions.height,
        poster,
        missingTiles,
    };
}
