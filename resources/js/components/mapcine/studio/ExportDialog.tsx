import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { AudioLines, Check, CircleAlert, Download, Image as ImageIcon, LoaderCircle, X } from 'lucide-react';
import { destinationPresets, frameCount, presetForAspect } from '@/data/export-plan';
import type { DestinationPreset } from '@/data/export-plan';
import { aspectRatios } from '@/data/map';
import type { Timeline } from '@/data/timeline';
import { videoDimensions } from '@/data/video-frame';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { canExportFrames, exportFrames } from '@/lib/export-frames';
import { exportFileName, exportProject, pickRecorderMimeType } from '@/lib/export-recorder';
import type { ExportFrameRate, ExportQuality, ExportTrip } from '@/lib/export-recorder';
import type { DuckWindow } from '@/data/music';
import { loadMusic } from '@/lib/music-render';
import { useStudioStore } from '@/stores/studio-store';

// Export dialog (V6): pick where the video is going, make it, watch it, then
// download. Where the browser has WebCodecs the video is made frame by frame,
// so it never drops a frame and does not depend on the tab playing smoothly;
// elsewhere it is recorded in real time as before.
type Aspect = (typeof aspectRatios)[number];

type ExportDialogProps = {
    trip: ExportTrip;
    timeline: Timeline;
    cameraRef: RefObject<StudioCameraHandle | null>;
    aspect: Aspect;
    onAspectChange: (aspect: Aspect) => void;
    composition: { width: number; height: number };
    title: string;
    narrationFilename?: string;
    getNarrationBlob: () => Blob | undefined;
    // Where the narration speaks, so the music dips there as in the preview.
    musicDucks?: DuckWindow[];
    onExportingChange: (running: boolean) => void;
    onTimeChange?: (seconds: number) => void;
    onClose: () => void;
};

type Status = 'idle' | 'exporting' | 'done' | 'error';
type Method = 'frames' | 'realtime';
type Result = { url: string; filename: string; size: number; posterUrl?: string; missingTiles: number; extension: 'mp4' | 'webm' };

function formatClock(totalSeconds: number) {
    const total = Math.max(0, Math.round(totalSeconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function formatSize(bytes: number) {
    return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

function triggerDownload(url: string, filename: string) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
}

function Toggle({ checked, disabled, onChange, label, hint, badge }: {
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    hint: string;
    badge?: string;
}) {
    return (
        <div className="flex items-start justify-between gap-4">
            <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                    {label}
                    {badge ? (
                        <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-teal-300 uppercase">{badge}</span>
                    ) : null}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-white/55">{hint}</p>
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={`mt-0.5 h-6 w-11 shrink-0 rounded-full p-0.5 transition ${checked ? 'bg-teal-500' : 'bg-white/20'} disabled:cursor-not-allowed disabled:opacity-40`}
            >
                <span className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
            </button>
        </div>
    );
}

// A small drawing of the frame with the areas the app's own buttons and
// captions usually cover, so important text can be kept out of them.
function SafeZones({ preset, aspect }: { preset: DestinationPreset; aspect: Aspect }) {
    const width = aspect.width >= aspect.height ? 96 : Math.round(96 * aspect.width / aspect.height);
    const height = Math.round(width * aspect.height / aspect.width);
    const { top, bottom, right } = preset.covered;
    return (
        <div className="flex items-center gap-3" data-testid="safe-zones">
            <div className="relative shrink-0 overflow-hidden rounded border border-white/30 bg-white/5" style={{ width, height }} aria-hidden="true">
                {top ? <div className="absolute inset-x-0 top-0 bg-amber-300/35" style={{ height: `${top * 100}%` }} /> : null}
                {bottom ? <div className="absolute inset-x-0 bottom-0 bg-amber-300/35" style={{ height: `${bottom * 100}%` }} /> : null}
                {right ? <div className="absolute right-0 bg-amber-300/35" style={{ top: `${top * 100}%`, bottom: `${bottom * 100}%`, width: `${right * 100}%` }} /> : null}
            </div>
            <p className="text-xs leading-relaxed text-white/60">
                {top || right
                    ? `${preset.label} covers the shaded edges with its own buttons and captions. Titles and text stay inside the clear area.`
                    : `${preset.label} shows the whole frame. The shaded strip is where its progress bar can sit.`}
            </p>
        </div>
    );
}

export default function ExportDialog({
    trip, timeline, cameraRef, aspect, onAspectChange, composition, title, narrationFilename, getNarrationBlob, musicDucks = [], onExportingChange, onTimeChange, onClose,
}: ExportDialogProps) {
    const [quality, setQuality] = useState<ExportQuality>('1080p');
    const [frameRate, setFrameRate] = useState<ExportFrameRate>(30);
    const [faster, setFaster] = useState(false);
    const [status, setStatus] = useState<Status>('idle');
    const [progress, setProgress] = useState(0);
    const [stage, setStage] = useState('');
    const [secondsLeft, setSecondsLeft] = useState<number | undefined>();
    const [error, setError] = useState('');
    const [result, setResult] = useState<Result | undefined>();
    const [method, setMethod] = useState<Method | undefined>();
    const abortRef = useRef<AbortController | undefined>(undefined);
    const urlsRef = useRef<string[]>([]);
    const panel = useRef<HTMLDivElement>(null);
    const trigger = useRef<Element | null>(null);

    // Move focus into the dialog on open and hand it back to the trigger
    // on close; the dialog mounts when it opens and unmounts when it closes.
    useEffect(() => {
        trigger.current = document.activeElement;
        panel.current?.focus();
        return () => {
            if (trigger.current instanceof HTMLElement) trigger.current.focus();
        };
    }, []);
    const recorder = useMemo(() => pickRecorderMimeType(), []);
    const total = timeline.total;
    const busy = status === 'exporting';
    const dimensions = videoDimensions(aspect, quality);
    const preset = presetForAspect(aspect.label);
    const story = useStudioStore((state) => state.story);
    const withAudio = !!narrationFilename || !!story?.music;

    // Frame by frame where this browser can encode the chosen size.
    useEffect(() => {
        let cancelled = false;
        canExportFrames(dimensions, frameRate, withAudio)
            .then((ok) => { if (!cancelled) setMethod(ok ? 'frames' : 'realtime'); })
            .catch(() => { if (!cancelled) setMethod('realtime'); });
        return () => { cancelled = true; };
    }, [dimensions.width, dimensions.height, frameRate, withAudio]); // eslint-disable-line react-hooks/exhaustive-deps

    // Download and poster URLs are revoked when the dialog closes.
    useEffect(() => () => {
        for (const url of urlsRef.current) URL.revokeObjectURL(url);
    }, []);

    function choosePreset(next: DestinationPreset) {
        const nextAspect = aspectRatios.find((item) => item.label === next.aspect);
        if (nextAspect) onAspectChange(nextAspect);
        setQuality(next.quality);
        setFrameRate(next.frameRate);
        setStatus('idle');
    }

    function clearResult() {
        for (const url of urlsRef.current) URL.revokeObjectURL(url);
        urlsRef.current = [];
        setResult(undefined);
    }

    async function makeVideo() {
        const camera = cameraRef.current;
        const canvas = camera?.getCanvas();
        if (!camera || !canvas) {
            setError('The map is not ready yet. Close this and try again once the map has loaded.');
            setStatus('error');
            return;
        }
        if (total <= 0) {
            setError('Add a destination before exporting — there is nothing to record yet.');
            setStatus('error');
            return;
        }

        clearResult();
        onExportingChange(true);
        const controller = new AbortController();
        abortRef.current = controller;
        setError('');
        setProgress(0);
        setSecondsLeft(undefined);
        setStage('Getting ready…');
        setStatus('exporting');
        try {
            // Story elements and music come from the store; the music is
            // rendered (or read from this browser) before the video starts.
            const story = useStudioStore.getState().story;
            const musicBuffer = story?.music ? await loadMusic(story.music.track, total + 2).catch(() => undefined) : undefined;
            if (story?.music && !musicBuffer) throw new Error('The music could not be prepared. Choose another track or remove the music, then try again.');
            const args = {
                canvas,
                camera,
                trip: { ...trip, story },
                timeline,
                composition,
                dimensions,
                narrationBlob: getNarrationBlob(),
                music: story?.music && musicBuffer ? { buffer: musicBuffer, settings: story.music, ducks: musicDucks } : undefined,
                options: { quality, frameRate, faster, hideWatermark: false },
                signal: controller.signal,
                onProgress: (seconds: number, totalSeconds: number) => {
                    setProgress(totalSeconds ? seconds / totalSeconds : 0);
                    onTimeChange?.(seconds);
                },
            };
            const exported = method === 'frames'
                ? await exportFrames({
                    ...args,
                    setTime: (seconds) => onTimeChange?.(seconds),
                    onProgress: (seconds, totalSeconds) => setProgress(totalSeconds ? seconds / totalSeconds : 0),
                    onStage: (next, detail) => {
                        if (next === 'tiles') setStage(`Loading the map for each place (${(detail?.done ?? 0) + 1} of ${detail?.count ?? 1})…`);
                        else if (next === 'frames') {
                            setStage(`Making frame ${detail?.done ?? 0} of ${detail?.count ?? 0}`);
                            setSecondsLeft(detail?.secondsLeft);
                        } else if (next === 'finishing') setStage('Finishing the file…');
                    },
                })
                : { ...await exportProject(args), poster: undefined, missingTiles: 0 };
            const url = URL.createObjectURL(exported.blob);
            const posterUrl = exported.poster ? URL.createObjectURL(exported.poster) : undefined;
            urlsRef.current = [url, ...(posterUrl ? [posterUrl] : [])];
            setResult({ url, filename: exportFileName(title, exported.extension), size: exported.blob.size, posterUrl, missingTiles: exported.missingTiles, extension: exported.extension });
            setStatus('done');
            onTimeChange?.(0);
        } catch (cause) {
            if (cause instanceof DOMException && cause.name === 'AbortError') {
                setStatus('idle');
            } else {
                setError(cause instanceof Error ? cause.message : 'Export failed. Try again.');
                setStatus('error');
            }
        } finally {
            abortRef.current = undefined;
            onExportingChange(false);
        }
    }

    // Tab stays inside the dialog; Escape closes when idle. While a render
    // is running Escape does nothing — Cancel (and its abort) stays the
    // only way out.
    function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key === 'Escape') {
            if (!busy) onClose();
            return;
        }
        if (event.key !== 'Tab') return;
        const element = panel.current;
        if (!element) return;
        const focusable = [...element.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])',
        )];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === element)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first.focus();
        }
    }

    const optionButton = (active: boolean) =>
        `rounded-lg border px-3 py-2 text-sm font-medium transition ${active
            ? 'border-teal-400 bg-teal-400/15 text-teal-200'
            : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'} disabled:cursor-not-allowed disabled:opacity-40`;
    const extension = method === 'frames' ? 'mp4' : (recorder?.extension ?? 'mp4');

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={busy ? undefined : onClose}>
            <div
                ref={panel}
                tabIndex={-1}
                className="mc-studio-dialog my-8 w-full max-w-lg rounded-2xl border border-white/10 bg-[#121c19] p-6 text-white shadow-2xl outline-none"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={onPanelKeyDown}
                role="dialog"
                aria-modal="true"
                aria-label="Export video"
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 className="font-display text-xl font-semibold">Export video</h2>
                        <p className="mt-1 text-sm text-white/60">
                            {formatClock(total)} · {aspect.label} · {dimensions.width} × {dimensions.height} · {frameRate} fps · {withAudio ? 'with sound' : 'video only'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={busy ? () => abortRef.current?.abort() : onClose}
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                        aria-label={busy ? 'Cancel export' : 'Close export'}
                        title={busy ? 'Cancel export' : 'Close'}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="mt-6 grid gap-5">
                    {status === 'done' ? null : <>
                    <div>
                        <p className="text-sm font-medium" id="export-destination">Where is it going?</p>
                        <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="export-destination">
                            {destinationPresets.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={preset?.id === item.id}
                                    disabled={busy}
                                    onClick={() => choosePreset(item)}
                                    className={`${optionButton(preset?.id === item.id)} text-left`}
                                >
                                    <span className="block">{item.label}</span>
                                    <span className="block text-[11px] font-normal opacity-70">{item.detail}</span>
                                </button>
                            ))}
                        </div>
                        {preset ? <div className="mt-3"><SafeZones preset={preset} aspect={aspect} /></div> : null}
                    </div>

                    <details className="group rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                        <summary className="cursor-pointer text-sm font-medium text-white/80">More settings</summary>
                        <div className="mt-3 grid gap-4 pb-1">
                            <div>
                                <p className="text-sm font-medium">Quality</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {(['720p', '1080p'] as ExportQuality[]).map((option) => (
                                        <button key={option} type="button" aria-pressed={quality === option} disabled={busy}
                                            onClick={() => { setQuality(option); setStatus('idle'); }} className={optionButton(quality === option)}>
                                            {option}
                                        </button>
                                    ))}
                                    <button type="button" disabled title="4K export comes with Pro" className={`${optionButton(false)} flex items-center gap-2`}>
                                        4K
                                        <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-teal-300 uppercase">Pro</span>
                                    </button>
                                </div>
                            </div>
                            <div>
                                <p className="text-sm font-medium">Frame rate</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {([30, 60] as ExportFrameRate[]).map((option) => (
                                        <button key={option} type="button" aria-pressed={frameRate === option} disabled={busy}
                                            onClick={() => { setFrameRate(option); setStatus('idle'); }} className={optionButton(frameRate === option)}>
                                            {option} fps
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <Toggle
                                checked={faster}
                                disabled={busy}
                                onChange={setFaster}
                                label="Smaller file"
                                hint="Uses a lower bit rate. Thin lines and labels look slightly softer."
                            />
                            <Toggle
                                checked={false}
                                disabled
                                onChange={() => undefined}
                                label="Hide watermark"
                                hint="The MapCine watermark stays on free exports. Removing it comes with Pro."
                                badge="Pro"
                            />
                        </div>
                    </details>

                    <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-white/60">
                        <AudioLines className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                        <span>
                            {narrationFilename ? `Your narration “${narrationFilename}” ` : ''}
                            {narrationFilename && story?.music ? 'and the music are' : narrationFilename ? 'is' : story?.music ? 'The music is' : ''}
                            {withAudio ? ' mixed into the video, in sync with the animation.' : 'No narration or music in this project, so the video has no sound.'}
                        </span>
                    </div>

                    <p className="text-xs leading-relaxed text-white/55" data-testid="export-method" data-method={method ?? 'checking'} data-frames={frameCount(total, frameRate)}>
                        {method === 'frames'
                            ? 'Made frame by frame: every frame is drawn after the map has fully loaded, so nothing is skipped. You can use other tabs while it works.'
                            : method === 'realtime'
                                ? `This browser records the video while it plays, so keep this tab visible.${recorder?.extension === 'webm' ? ' It saves WebM instead of MP4.' : ''}`
                                : 'Checking what this browser can do…'}
                    </p>
                    </>}

                    {status === 'exporting' ? (
                        <div role="status" aria-live="polite">
                            <div className="flex items-center justify-between gap-3 text-xs text-white/60">
                                <span className="inline-flex items-center gap-1.5">
                                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> {stage}
                                </span>
                                <span className="tabular-nums" data-testid="export-time-left">
                                    {secondsLeft !== undefined ? `about ${formatClock(secondsLeft)} left` : `${formatClock(progress * total)} / ${formatClock(total)}`}
                                </span>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                                <div className="h-full rounded-full bg-teal-400 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                            </div>
                        </div>
                    ) : null}

                    {status === 'done' && result ? (
                        <div className="rounded-xl border border-teal-400/40 bg-teal-400/10 p-3">
                            <p className="flex items-center gap-2 text-sm font-medium text-teal-200">
                                <Check className="h-4 w-4" /> Your video is ready. Watch it, then download.
                            </p>
                            <video
                                data-testid="export-preview"
                                className="mt-3 max-h-72 w-full rounded-lg bg-black"
                                src={result.url}
                                poster={result.posterUrl}
                                controls
                                playsInline
                                aria-label="Preview of your video"
                            />
                            <p className="mt-2 text-xs text-white/60">{result.filename} · {formatSize(result.size)}</p>
                            {result.missingTiles > 0 ? (
                                <p className="mt-1 text-xs text-amber-200/90">
                                    The map was slow to load for {result.missingTiles} frame{result.missingTiles === 1 ? '' : 's'}. If you see blank patches, make it again.
                                </p>
                            ) : null}
                            {result.posterUrl ? (
                                <button
                                    type="button"
                                    onClick={() => triggerDownload(result.posterUrl!, result.filename.replace(/\.\w+$/, '-poster.jpg'))}
                                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 transition hover:bg-white/10"
                                >
                                    <ImageIcon className="h-4 w-4" /> Save cover picture
                                </button>
                            ) : null}
                        </div>
                    ) : null}

                    {status === 'error' && error ? (
                        <p className="flex items-start gap-2 rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-200" role="alert">
                            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                        </p>
                    ) : null}
                </div>

                <div className="mt-6 flex flex-wrap justify-end gap-2">
                    {busy ? (
                        <button
                            type="button"
                            onClick={() => abortRef.current?.abort()}
                            className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10"
                        >
                            Cancel export
                        </button>
                    ) : status === 'done' && result ? (
                        <>
                            <button
                                type="button"
                                onClick={() => { clearResult(); setStatus('idle'); }}
                                className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10"
                            >
                                Change settings
                            </button>
                            <button
                                type="button"
                                onClick={() => triggerDownload(result.url, result.filename)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-400"
                            >
                                <Download className="h-4 w-4" /> Download {result.extension === 'webm' ? 'WebM' : 'MP4'}
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={!method}
                                onClick={() => void makeVideo()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-400 disabled:opacity-50"
                            >
                                Make {extension === 'webm' ? 'WebM' : 'MP4'} video
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
