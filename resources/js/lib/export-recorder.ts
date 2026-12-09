import { cameraAtTime, visibleAt } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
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

export type ExportQuality = '720p' | '1080p';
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

function exportDimensions(aspect: number, quality: ExportQuality) {
    const base = quality === '720p' ? 720 : 1080;
    const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);
    return aspect >= 1
        ? { width: even(base * aspect), height: base }
        : { width: base, height: even(base / aspect) };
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
function drawDestinationPin(ctx: CanvasRenderingContext2D, x: number, y: number, index: number, scale: number) {
    const radius = Math.max(10, 15 * scale);
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.55, y - radius * 0.4);
    ctx.lineTo(x + radius * 0.55, y - radius * 0.4);
    ctx.lineTo(x, y + 2);
    ctx.closePath();
    ctx.fillStyle = '#99f6e4';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - radius, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#99f6e4';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeStyle = '#0f766e';
    ctx.stroke();
    ctx.fillStyle = '#0d1512';
    ctx.font = `700 ${Math.round(radius * 1.05)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), x, y - radius);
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
    const { canvas, camera, trip, timeline, narrationBlob, options, signal, onProgress } = args;
    if (!timeline.total || timeline.total <= 0) {
        throw new Error('Add a destination before exporting — there is nothing to record yet.');
    }
    const picked = pickRecorderMimeType();
    if (!picked) throw new Error('This browser cannot record video. Try Chrome or Safari.');

    if (canvas.clientWidth <= 0 || canvas.clientHeight <= 0) {
        throw new Error('The map is not ready yet. Close this and try again once the map has loaded.');
    }
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const { width, height } = exportDimensions(aspect, options.quality);
    const scale = width / canvas.clientWidth;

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
    let drawing = false;
    let raf = 0;
    // Arrow functions, not hoisted declarations: ctx is narrowed to non-null
    // above, and that narrowing only reaches closures created after the check.
    const drawFrame = () => {
        ctx.drawImage(canvas, 0, 0, width, height);
        for (const [index, stop] of trip.destinations.entries()) {
            const point = onScreen(camera, stop.lng, stop.lat, canvas.clientWidth, canvas.clientHeight);
            if (point) drawDestinationPin(ctx, point.x * scale, point.y * scale, index, scale);
        }
        for (const pin of trip.customPins ?? []) {
            const point = onScreen(camera, pin.lng, pin.lat, canvas.clientWidth, canvas.clientHeight);
            if (point) drawCustomPin(ctx, point.x * scale, point.y * scale, pin, scale);
        }
        drawCallouts(ctx, camera, timeline.callouts, trip.destinations, currentTime, scale);
        if (!options.hideWatermark) drawWatermark(ctx, width, height);
    };
    const loop = () => {
        if (!drawing) return;
        drawFrame();
        raf = requestAnimationFrame(loop);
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
        const startFrame = cameraAtTime(trip, 0, timeline);
        if (startFrame) camera.seek(startFrame);
        drawFrame();
        onProgress?.(0, timeline.total);
        recorder.start(250);
        recorderStarted = true;
        drawing = true;
        loop();
        if (audioSource && audioContext) {
            await audioContext.resume();
            audioSource.start();
            audioSource.stop(audioContext.currentTime + timeline.total);
        }
        await Promise.race([startPlayback(), aborted]);
        if (cancelled) throw new DOMException('Export cancelled.', 'AbortError');
        // Let the final frame reach the recorder before stopping it.
        await new Promise((resolve) => setTimeout(resolve, 400));
    } catch (error) {
        runError = error;
    } finally {
        drawing = false;
        cancelAnimationFrame(raf);
        if (signal && onAbort) signal.removeEventListener('abort', onAbort);
        if (recorder.state === 'recording') recorder.stop();
        await audioContext?.close().catch(() => undefined);
    }
    if (recorderStarted) await recorded;
    if (runError) throw runError;

    return {
        blob: new Blob(chunks, { type: picked.mimeType.split(';')[0] }),
        extension: picked.extension,
        width,
        height,
    };
}
