import { cameraAtTime, visibleAt } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import type { ExportQuality } from '@/data/video-frame';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { musicGainCurve } from '@/data/music';
import type { DuckWindow } from '@/data/music';
import { paintStory, sceneStarts, storyCaptions } from '@/data/story-paint';
import { pinLabel } from '@/data/story-styles';
import type { Callout, CustomPin, Destination, FlowArrow, Highlight, MusicSettings, StorySettings, TripTiming } from '@/types/project';
import { pinImages } from './pin-images';
import { loadImage, waitForStoryFonts } from './story-assets';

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
    story?: StorySettings;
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
    // Background music already rendered or decoded, and where the narration speaks.
    music?: { buffer: AudioBuffer; settings: MusicSettings; ducks: DuckWindow[] };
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

// The pin chip the studio shows: icon and label on a dark box, sitting on the point.
function drawCustomPin(ctx: CanvasRenderingContext2D, x: number, y: number, pin: CustomPin, icon?: HTMLImageElement) {
    const label = pin.label.trim() || pinLabel(pin.type);
    ctx.font = '500 12px Inter, sans-serif';
    const iconSize = 16;
    const padding = 8;
    const gap = 6;
    const textWidth = Math.min(130, ctx.measureText(label).width);
    const boxWidth = padding * 2 + iconSize + gap + textWidth;
    const boxHeight = 26;
    const boxX = x - boxWidth / 2;
    const boxY = y - boxHeight;
    roundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 6);
    ctx.fillStyle = '#0d1512';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();
    if (icon) ctx.drawImage(icon, boxX + padding, boxY + (boxHeight - iconSize) / 2, iconSize, iconSize);
    else {
        ctx.beginPath();
        ctx.arc(boxX + padding + iconSize / 2, boxY + boxHeight / 2, 5, 0, Math.PI * 2);
        ctx.fillStyle = pin.color || '#14b8a6';
        ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, boxX + padding + iconSize + gap, boxY + boxHeight / 2, textWidth);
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
        // Only location tags sit on the map; other caption styles are painted by paintStory.
        if (item.preset && item.preset !== 'tag') continue;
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

type CompositorArgs = Pick<ExportProjectArgs, 'canvas' | 'camera' | 'trip' | 'timeline' | 'composition' | 'dimensions'> & {
    hideWatermark: boolean;
    // Frame-by-frame export reads every frame's pixels back.
    readPixels?: boolean;
};

// The export picture for one moment: the map frame, then the pins, tags and
// story layer the studio shows as DOM, then the watermark. Fonts, the logo and
// pin icons load first, so no frame uses a fallback font or misses the logo.
// Both export paths (real-time recording and frame by frame) use this.
export async function createCompositor({ canvas, camera, trip, timeline, composition, dimensions, hideWatermark, readPixels = false }: CompositorArgs) {
    if (canvas.clientWidth !== composition.width || canvas.clientHeight !== composition.height) {
        throw new Error('The map is not ready yet. Close this and try again once the map has loaded.');
    }
    const { width, height } = dimensions;
    const scaleX = width / composition.width;
    const scaleY = height / composition.height;
    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const ctx = offscreen.getContext('2d', { willReadFrequently: readPixels });
    if (!ctx) throw new Error('The export canvas could not be created.');

    const story = trip.story;
    const captions = storyCaptions(timeline.callouts, trip.destinations);
    const starts = sceneStarts(timeline.stops);
    await waitForStoryFonts(story);
    const logo = story?.logo ? await loadImage(story.logo.src).catch(() => undefined) : undefined;
    const pinIcons = await pinImages(trip.customPins ?? []);

    function draw(time: number) {
        if (!ctx) return;
        ctx.drawImage(canvas, 0, 0, width, height);
        ctx.save();
        ctx.scale(scaleX, scaleY);
        for (const [index, stop] of trip.destinations.entries()) {
            const point = onScreen(camera, stop.lng, stop.lat, composition.width, composition.height);
            if (point) drawDestinationPin(ctx, point.x, point.y, index);
        }
        for (const pin of trip.customPins ?? []) {
            const point = onScreen(camera, pin.lng, pin.lat, composition.width, composition.height);
            if (point) drawCustomPin(ctx, point.x, point.y, pin, pinIcons.get(`${pin.type}:${pin.color}`));
        }
        drawCallouts(ctx, camera, timeline.callouts, trip.destinations, time, 1);
        ctx.restore();
        if (story) paintStory(ctx, { width, height, time, total: timeline.total, story, captions, sceneStarts: starts, logo });
        if (!hideWatermark) drawWatermark(ctx, width, height);
    }
    function pixels() {
        return ctx!.getImageData(0, 0, width, height).data;
    }
    return { offscreen, draw, pixels };
}

export function videoBitrate(quality: ExportQuality, faster: boolean) {
    return quality === '720p' ? (faster ? 5_000_000 : 10_000_000) : (faster ? 8_000_000 : 16_000_000);
}

export async function exportProject(args: ExportProjectArgs): Promise<ExportResult> {
    const { canvas, camera, trip, timeline, composition, dimensions, narrationBlob, music, options, signal, onProgress } = args;
    if (!timeline.total || timeline.total <= 0) {
        throw new Error('Add a destination before exporting — there is nothing to record yet.');
    }
    const picked = pickRecorderMimeType();
    if (!picked) throw new Error('This browser cannot record video. Try Chrome or Safari.');

    const compositor = await createCompositor({ canvas, camera, trip, timeline, composition, dimensions, hideWatermark: options.hideWatermark });
    const { offscreen } = compositor;
    const scaleX = dimensions.width / composition.width;
    const scaleY = dimensions.height / composition.height;

    // Narration: decode once, then feed it into the recording through a
    // MediaStreamDestination. The source starts in the same tick as the
    // camera playback, so the voice stays in sync with the animation.
    // Music joins the same destination through a gain node that follows the
    // volume curve the preview uses.
    let audioContext: AudioContext | undefined;
    let audioSource: AudioBufferSourceNode | undefined;
    let musicSource: AudioBufferSourceNode | undefined;
    let musicGain: GainNode | undefined;
    let audioDestination: MediaStreamAudioDestinationNode | undefined;
    if (narrationBlob || music) {
        audioContext = new AudioContext();
        audioDestination = audioContext.createMediaStreamDestination();
    }
    if (narrationBlob && audioContext && audioDestination) {
        try {
            const buffer = await audioContext.decodeAudioData(await narrationBlob.arrayBuffer());
            audioSource = audioContext.createBufferSource();
            audioSource.buffer = buffer;
            audioSource.connect(audioDestination);
        } catch {
            await audioContext.close().catch(() => undefined);
            throw new Error('The narration could not be decoded, so the export was stopped. Remove the narration or try another audio file.');
        }
    }
    if (music && audioContext && audioDestination) {
        musicSource = audioContext.createBufferSource();
        musicSource.buffer = music.buffer;
        musicSource.loop = music.settings.track === 'upload';
        musicGain = audioContext.createGain();
        musicGain.gain.value = 0;
        musicSource.connect(musicGain).connect(audioDestination);
    }

    const videoTrack = offscreen.captureStream(options.frameRate).getVideoTracks()[0];
    if (!videoTrack) throw new Error('The export canvas could not be captured.');
    const stream = new MediaStream([
        videoTrack,
        ...(audioDestination ? audioDestination.stream.getAudioTracks() : []),
    ]);
    const videoBitsPerSecond = videoBitrate(options.quality, options.faster);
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
    const drawFrame = () => {
        compositor.draw(currentTime);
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
        if (audioContext) {
            await audioContext.resume();
            const at = audioContext.currentTime;
            if (audioSource) {
                audioSource.start(at);
                audioSource.stop(at + timeline.total);
            }
            if (musicSource && musicGain && music) {
                const curve = musicGainCurve(0, timeline.total, music.settings, music.ducks);
                musicGain.gain.setValueCurveAtTime(curve, at, Math.max(0.05, (curve.length - 1) / 20));
                musicSource.start(at);
                musicSource.stop(at + timeline.total);
            }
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
        width: dimensions.width,
        height: dimensions.height,
    };
}
