import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { AudioLines, Check, CircleAlert, Download, LoaderCircle, X } from 'lucide-react';
import type { Timeline } from '@/data/timeline';
import { videoDimensions } from '@/data/video-frame';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { exportFileName, exportProject, pickRecorderMimeType } from '@/lib/export-recorder';
import type { ExportFrameRate, ExportQuality, ExportTrip } from '@/lib/export-recorder';
import type { DuckWindow } from '@/data/music';
import { loadMusic } from '@/lib/music-render';
import { useStudioStore } from '@/stores/studio-store';

// Export dialog: the finished project becomes a video file. Our own layout —
// one option per row, grouped by what it changes — with the length, shape,
// and narration of the current project shown up front so there are no
// surprises at download time.
type ExportDialogProps = {
    trip: ExportTrip;
    timeline: Timeline;
    cameraRef: RefObject<StudioCameraHandle | null>;
    aspect: { label: string; width: number; height: number };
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

export default function ExportDialog({
    trip, timeline, cameraRef, aspect, composition, title, narrationFilename, getNarrationBlob, musicDucks = [], onExportingChange, onTimeChange, onClose,
}: ExportDialogProps) {
    const [quality, setQuality] = useState<ExportQuality>('1080p');
    const [frameRate, setFrameRate] = useState<ExportFrameRate>(30);
    const [faster, setFaster] = useState(false);
    const [status, setStatus] = useState<Status>('idle');
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState('');
    const [result, setResult] = useState<{ url: string; filename: string; size: number } | undefined>();
    const abortRef = useRef<AbortController | undefined>(undefined);
    const resultUrlRef = useRef('');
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
    // MP4 first where the browser can record it; WebM is the honest fallback.
    const recorder = useMemo(() => pickRecorderMimeType(), []);
    const total = timeline.total;
    const busy = status === 'exporting';
    const dimensions = videoDimensions(aspect, quality);

    // The download URL is revoked when the dialog closes.
    useEffect(() => () => {
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    }, []);

    function downloadAgain() {
        if (result) triggerDownload(result.url, result.filename);
    }

    async function download() {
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

        if (resultUrlRef.current) {
            URL.revokeObjectURL(resultUrlRef.current);
            resultUrlRef.current = '';
        }
        onExportingChange(true);
        const controller = new AbortController();
        abortRef.current = controller;
        setError('');
        setResult(undefined);
        setProgress(0);
        setStatus('exporting');
        try {
            // Story elements and music come from the store; the music is
            // rendered (or read from this browser) before recording starts.
            const story = useStudioStore.getState().story;
            const musicBuffer = story?.music ? await loadMusic(story.music.track, total + 2).catch(() => undefined) : undefined;
            if (story?.music && !musicBuffer) throw new Error('The music could not be prepared. Choose another track or remove the music, then try again.');
            const exported = await exportProject({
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
                onProgress: (seconds, totalSeconds) => {
                    setProgress(totalSeconds ? seconds / totalSeconds : 0);
                    onTimeChange?.(seconds);
                },
            });
            const url = URL.createObjectURL(exported.blob);
            const filename = exportFileName(title, exported.extension);
            resultUrlRef.current = url;
            triggerDownload(url, filename);
            setResult({ url, filename, size: exported.blob.size });
            setStatus('done');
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
    // only way out, exactly as before.
    function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key === 'Escape') {
            if (!busy) onClose();
            return;
        }
        if (event.key !== 'Tab') return;
        const element = panel.current;
        if (!element) return;
        const focusable = [...element.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
                            {formatClock(total)} · {aspect.label} · {dimensions.width} × {dimensions.height} · {narrationFilename ? 'with narration' : 'video only'}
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
                    <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-medium">File type</span>
                        <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium">MP4 Video</span>
                    </div>

                    <div>
                        <p className="text-sm font-medium">Quality</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(['720p', '1080p'] as ExportQuality[]).map((option) => (
                                <button
                                    key={option}
                                    type="button"
                                    aria-pressed={quality === option}
                                    disabled={busy}
                                    onClick={() => setQuality(option)}
                                    className={optionButton(quality === option)}
                                >
                                    {option}
                                </button>
                            ))}
                            <button
                                type="button"
                                disabled
                                title="4K export comes with Pro"
                                className={`${optionButton(false)} flex items-center gap-2`}
                            >
                                4K
                                <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-teal-300 uppercase">Pro</span>
                            </button>
                        </div>
                    </div>

                    <div>
                        <p className="text-sm font-medium">Frame rate</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {([30, 60] as ExportFrameRate[]).map((option) => (
                                <button
                                    key={option}
                                    type="button"
                                    aria-pressed={frameRate === option}
                                    disabled={busy}
                                    onClick={() => setFrameRate(option)}
                                    className={optionButton(frameRate === option)}
                                >
                                    {option} fps
                                </button>
                            ))}
                        </div>
                    </div>

                    <Toggle
                        checked={faster}
                        disabled={busy}
                        onChange={setFaster}
                        label="Faster export"
                        hint="Exports quicker. Thin lines and labels look slightly softer."
                    />
                    <Toggle
                        checked={false}
                        disabled
                        onChange={() => undefined}
                        label="Hide watermark"
                        hint="The MapCine watermark stays on free exports. Removing it comes with Pro."
                        badge="Pro"
                    />

                    <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-white/60">
                        <AudioLines className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                        {narrationFilename
                            ? <span>Your narration “{narrationFilename}” is mixed into the video, in sync with the animation.</span>
                            : <span>No narration in this project — the export is video only. Add one from the Narration track to include a voiceover.</span>}
                    </div>

                    {recorder?.extension === 'webm' ? (
                        <p className="text-xs leading-relaxed text-amber-200/90">
                            This browser records WebM, so the file will download as .webm instead of .mp4.
                        </p>
                    ) : null}

                    {status === 'exporting' ? (
                        <div>
                            <div className="flex items-center justify-between text-xs text-white/60">
                                <span className="inline-flex items-center gap-1.5">
                                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Recording your map…
                                </span>
                                <span className="tabular-nums">{formatClock(progress * total)} / {formatClock(total)}</span>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                                <div className="h-full rounded-full bg-teal-400 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-white/50">
                                Keep this tab visible while exporting — recording pauses if the tab is hidden.
                            </p>
                        </div>
                    ) : null}

                    {status === 'done' && result ? (
                        <div className="rounded-xl border border-teal-400/40 bg-teal-400/10 p-4">
                            <p className="flex items-center gap-2 text-sm font-medium text-teal-200">
                                <Check className="h-4 w-4" /> Your video downloaded
                            </p>
                            <p className="mt-1 text-sm text-white/70">{result.filename} · {formatSize(result.size)}</p>
                            <button
                                type="button"
                                onClick={downloadAgain}
                                className="mt-3 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 transition hover:bg-white/10"
                            >
                                Download again
                            </button>
                        </div>
                    ) : null}

                    {status === 'error' && error ? (
                        <p className="flex items-start gap-2 rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-200" role="alert">
                            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                        </p>
                    ) : null}
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    {busy ? (
                        <button
                            type="button"
                            onClick={() => abortRef.current?.abort()}
                            className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10"
                        >
                            Cancel export
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10"
                            >
                                {status === 'done' ? 'Done' : 'Close'}
                            </button>
                            <button
                                type="button"
                                onClick={() => void download()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-400"
                            >
                                <Download className="h-4 w-4" /> Download {recorder?.extension === 'webm' ? 'WebM' : 'MP4'}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
