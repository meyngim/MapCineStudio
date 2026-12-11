import { cameraAtTime, visibleAt } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import type { ExportQuality } from '@/data/video-frame';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import type { Callout, CustomPin, Destination, FlowArrow, Highlight, TripTiming } from '@/types/project';

// Client-side export: the live map animation is played back through the
// project's own timing model (camera.play + cameraAtTime) while a
// MediaRecorder captures a compositing canvas. The compositing canvas
// redraws the map frame every animation frame and paints the overlays the
// studio renders as DOM markers — destination pins, custom pins, callouts —
// plus the MapCine watermark, because DOM markers are not part of the WebGL
// canvas. Routes, highlights, and flow arrows are MapLibre layers, so they
// are already in the captured map frame.
//
// The map itself needs preserveDrawingBuffer (set in StudioCanvas) or
// drawImage would read a blank buffer once the frame has been presented.

export type { ExportQuality } from '@/data/video-frame';
export type ExportFrameRate = 30 | 60;

export type ExportOptions = {
    quality: ExportQuality;
    frameRate: ExportFrameRate;
    // Lower bitrate: quicker to encode and smaller, thin lines and labels
    // look slightly softer.
    faster: boolean;
    // Watermark removal is a Pro feature; the dialog keeps this off in V1.
    hideWatermark: boolean;
};

export type ExportTrip = TripTiming & {
    highlights?: Highlight[];
    callouts?: Callout[];
    flowArrows?: FlowArrow[];
    customPins?: CustomPin[];
};

export type ExportResult = {
    blob: Blob;
    extension: 'mp4' | 'webm';
    width: number;
    height: number;
};

export type ExportProjectArgs = {
    canvas: HTMLCanvasElement;
    camera: StudioCameraHandle;
    trip: ExportTrip;
    timeline: Timeline;
    composition: { width: number; height: number };
    dimensions: { width: number; height: number };
    narrationBlob?: Blob;
    options: ExportOptions;
    signal?: AbortSignal;
    onProgress?: (seconds: number, total: number) => void;
};

const mimeCandidates: { mimeType: string; extension: 'mp4' | 'webm' }[] = [
    { mimeType: 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
];

// The best container this browser can record. MP4 first (Chrome and Safari
// record it); WebM is the honest fallback, never faked as MP4.
export function pickRecorderMimeType() {
    if (typeof MediaRecorder === 'undefined') return undefined;
    return mimeCandidates.find(({ mimeType }) => MediaRecorder.isTypeSupported(mimeType));
}

export function exportFileName(title: string, extension: 'mp4' | 'webm') {
    const slug = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'mapcine';
    return `${slug}.${extension}`;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

function onScreen(camera: StudioCameraHandle, lng: number, lat: number, cssWidth: number, cssHeight: number) {
    const point = camera.project(lng, lat);
    if (!point) return undefined;
    if (point.x < -60 || point.x > cssWidth + 60 || point.y < -60 || point.y > cssHeight + 60) return undefined;
    return point;
}

// The numbered teal pin, matching the one on the studio canvas.
function drawDestinationPin(ctx: CanvasRenderingContext2D, x: number, y: number, index: number) {
    ctx.save();
    ctx.translate(x - 17, y - 34);
    ctx.scale(34 / 24, 34 / 24);
    const outline = new Path2D('M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0');
    ctx.fillStyle = '#99f6e4';
    ctx.strokeStyle = '#0f766e';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.7;
    ctx.fill(outline);
    ctx.stroke(outline);
    ctx.beginPath();
    ctx.arc(12, 10, 3, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();

    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0d1512';
    ctx.fillText(String(index + 1), x, y - 22);
}

function drawCustomPin(ctx: CanvasRenderingContext2D, x: number, y: number, pin: CustomPin, scale: number) {
    const radius = Math.max(8, 11 * scale);
    ctx.beginPath();
    ctx.arc(x, y - radius, radius, 0, Math.PI * 2);
    ctx.fillStyle = pin.color || '#14b8a6';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    if (!pin.label.trim()) return;

    ctx.font = `500 ${Math.round(Math.max(11, 13 * scale))}px Inter, sans-serif`;
    const padding = 6 * scale;
    const textWidth = ctx.measureText(pin.label).width;
    const boxHeight = Math.round(20 * scale);
    const boxX = x + radius + 4;
    const boxY = y - radius - boxHeight / 2;
    roundedRect(ctx, boxX, boxY, textWidth + padding * 2, boxHeight, boxHeight / 2);
    ctx.fillStyle = 'rgba(13, 21, 18, 0.88)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.label, boxX + padding, y - radius);
}

function drawCallouts(
    ctx: CanvasRenderingContext2D, camera: StudioCameraHandle, callouts: Timeline['callouts'],
    destinations: Destination[], time: number, scale: number,
) {
    const stops = new Map(destinations.map((stop) => [stop.id, stop]));
    const stack = new Map<string, number>();
    for (const block of callouts) {
        const { item } = block;
        const stop = stops.get(item.destinationId);
        if (!stop || !item.text.trim() || !visibleAt(block, time)) continue;
        const point = camera.project(stop.lng, stop.lat);
        if (!point) continue;
        const level = stack.get(item.destinationId) ?? 0;
        stack.set(item.destinationId, level + 1);

        const fontSize = Math.round((item.kind === 'number' ? 17 : 14) * scale);
        ctx.font = `${item.kind === 'number' ? '700' : '600'} ${fontSize}px ${item.kind === 'number' ? 'Sora, Inter' : 'Inter'}, sans-serif`;
        const paddingX = 10 * scale;
        const paddingY = 7 * scale;
        const boxWidth = ctx.measureText(item.text).width + paddingX * 2;
        const boxHeight = fontSize + paddingY * 2;
        const x = point.x * scale - boxWidth / 2;
        const y = point.y * scale - (35 + 42 * level) * scale - boxHeight;
        roundedRect(ctx, x, y, boxWidth, boxHeight, 8 * scale);
        ctx.fillStyle = 'rgba(13, 21, 18, 0.92)';
        ctx.fill();
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.6)';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.text, point.x * scale, y + boxHeight / 2);
    }
}

function drawWatermark(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const fontSize = Math.max(16, Math.round(height * 0.026));
    ctx.font = `700 ${fontSize}px Sora, Inter, sans-serif`;
    const label = 'MapCine';
    const textWidth = ctx.measureText(label).width;
    const paddingX = Math.round(fontSize * 0.7);
    const paddingY = Math.round(fontSize * 0.45);
    const boxWidth = textWidth + paddingX * 2;
    const boxHeight = fontSize + paddingY * 2;
    const margin = Math.round(height * 0.03);
    const x = width - margin - boxWidth;
    const y = height - margin - boxHeight;
    roundedRect(ctx, x, y, boxWidth, boxHeight, boxHeight / 2);
    ctx.fillStyle = 'rgba(13, 21, 18, 0.55)';
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + boxWidth / 2, y + boxHeight / 2 + 1);
}

export async function exportProject(args: ExportProjectArgs): Promise<ExportResult> {
    const { canvas, camera, trip, timeline, composition, dimensions, narrationBlob, options, signal, onProgress } = args;
    if (!timeline.total || timeline.total <= 0) {
        throw new Error('Add a destination before exporting — there is nothing to record yet.');
    }
    const picked = pickRecorderMimeType();
    if (!picked) throw new Error('This browser cannot record video. Try Chrome or Safari.');

    if (canvas.clientWidth !== composition.width || canvas.clientHeight !== composition.height) {
        throw new Error('The map is not ready yet. Close this and try again once the map has loaded.');
    }
    const { width, height } = dimensions;
    const scaleX = width / composition.width;
    const scaleY = height / composition.height;

    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const ctx = offscreen.getContext('2d');
    if (!ctx) throw new Error('The export canvas could not be created.');

    // Narration: decode once, then feed it into the recording through a
    // MediaStreamDestination. The source starts in the same tick as the
    // camera playback, so the voice stays in sync with the animation.
    let audioContext: AudioContext | undefined;
    let audioSource: AudioBufferSourceNode | undefined;
    let audioDestination: MediaStreamAudioDestinationNode | undefined;
    if (narrationBlob) {
        try {
            audioContext = new AudioContext();
            const buffer = await audioContext.decodeAudioData(await narrationBlob.arrayBuffer());
            audioDestination = audioContext.createMediaStreamDestination();
            audioSource = audioContext.createBufferSource();
            audioSource.buffer = buffer;
            audioSource.connect(audioDestination);
        } catch {
            await audioContext?.close().catch(() => undefined);
            throw new Error('The narration could not be decoded, so the export was stopped. Remove the narration or try another audio file.');
        }
    }

    const videoTrack = offscreen.captureStream(options.frameRate).getVideoTracks()[0];
    if (!videoTrack) throw new Error('The export canvas could not be captured.');
    const stream = new MediaStream([
        videoTrack,
        ...(audioDestination ? audioDestination.stream.getAudioTracks() : []),
    ]);
    const videoBitsPerSecond = options.quality === '720p'
        ? (options.faster ? 5_000_000 : 10_000_000)
        : (options.faster ? 8_000_000 : 16_000_000);
    const recorder = new MediaRecorder(stream, {
        mimeType: picked.mimeType,
        videoBitsPerSecond,
        ...(audioDestination ? { audioBitsPerSecond: 128_000 } : {}),
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    const recorded = new Promise<void>((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = () => reject(new Error('Recording failed in this browser.'));
    });

    let currentTime = 0;
    let releaseRender: (() => void) | undefined;
    let resolveRender: (() => void) | undefined;
    let renderTimeout: ReturnType<typeof setTimeout> | undefined;
    function waitForRender() {
        return new Promise<void>((resolve, reject) => {
            resolveRender = () => {
                clearTimeout(renderTimeout);
                resolveRender = undefined;
                resolve();
            };
            renderTimeout = setTimeout(() => reject(new Error('The map did not render. Keep this tab visible and try again.')), 4000);
        });
    }
    // Arrow functions, not hoisted declarations: ctx is narrowed to non-null
    // above, and that narrowing only reaches closures created after the check.
    const drawFrame = () => {
        ctx.drawImage(canvas, 0, 0, width, height);
        ctx.save();
        ctx.scale(scaleX, scaleY);
        for (const [index, stop] of trip.destinations.entries()) {
            const point = onScreen(camera, stop.lng, stop.lat, composition.width, composition.height);
            if (point) drawDestinationPin(ctx, point.x, point.y, index);
        }
        for (const pin of trip.customPins ?? []) {
            const point = onScreen(camera, pin.lng, pin.lat, composition.width, composition.height);
            if (point) drawCustomPin(ctx, point.x, point.y, pin, 1);
        }
        drawCallouts(ctx, camera, timeline.callouts, trip.destinations, currentTime, 1);
        ctx.restore();
        if (!options.hideWatermark) drawWatermark(ctx, width, height);
        resolveRender?.();
    };

    // A function, not a promise created up front: camera.play() starts the
    // animation the moment it is called, so it must only run once the
    // recorder is already capturing.
    function startPlayback() {
        return new Promise<void>((resolve, reject) => {
            camera.play({
                trip,
                timeline,
                from: 0,
                onTime: (seconds) => {
                    currentTime = seconds;
                    onProgress?.(seconds, timeline.total);
                },
                onFinish: (failed) => {
                    if (failed) reject(new Error('The map playback failed during export.'));
                    else resolve();
                },
            });
        });
    }

    // Cancel must win over a playback finish: camera.stop() resolves the
    // playback promise synchronously, so without this flag the race below
    // would settle as a success and download a truncated clip.
    let cancelled = false;
    let onAbort: (() => void) | undefined;
    const aborted = new Promise<never>((_, reject) => {
        if (!signal) return;
        if (signal.aborted) {
            cancelled = true;
            reject(new DOMException('Export cancelled.', 'AbortError'));
            return;
        }
        onAbort = () => {
            cancelled = true;
            camera.stop();
            reject(new DOMException('Export cancelled.', 'AbortError'));
        };
        signal.addEventListener('abort', onAbort, { once: true });
    });

    let recorderStarted = false;
    let runError: unknown;
    try {
        releaseRender = camera.captureRenders(Math.max(scaleX, scaleY), drawFrame);
        const firstFrame = waitForRender();
        const startFrame = cameraAtTime(trip, 0, timeline);
        if (startFrame) camera.seek(startFrame);
        onProgress?.(0, timeline.total);
        await Promise.race([firstFrame, aborted]);
        recorder.start(250);
        recorderStarted = true;
        if (audioSource && audioContext) {
            await audioContext.resume();
            audioSource.start();
            audioSource.stop(audioContext.currentTime + timeline.total);
        }
        await Promise.race([startPlayback(), aborted]);
        if (cancelled) throw new DOMException('Export cancelled.', 'AbortError');
        // Composite only after the WebGL renderer has painted this camera pose.
        await Promise.race([waitForRender(), aborted]);
        await Promise.race([new Promise((resolve) => setTimeout(resolve, 80)), aborted]);
    } catch (error) {
        runError = error;
    } finally {
        clearTimeout(renderTimeout);
        releaseRender?.();
        stream.getTracks().filter((track) => track.kind === 'audio').forEach((track) => track.stop());
        if (signal && onAbort) signal.removeEventListener('abort', onAbort);
        if (recorder.state === 'recording') recorder.stop();
        await audioContext?.close().catch(() => undefined);
    }
    try {
        if (recorderStarted) await recorded;
    } finally {
        videoTrack.stop();
    }
    if (runError) throw runError;

    return {
        blob: new Blob(chunks, { type: picked.mimeType.split(';')[0] }),
        extension: picked.extension,
        width,
        height,
    };
}
