import { Check, ChevronLeft, ChevronRight, Play, Square } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { cameraLimits, cameraPresets } from '@/data/camera-presets';
import type { CameraPresetId } from '@/data/camera-presets';
import type { CameraEasing, CameraKeyframe, Destination, HoldMotion, KeyframeChanges } from '@/types/project';
import EasingPicker from './EasingPicker';
import { holdMotions } from '@/data/hold-motion';
import { tripCameraPresets } from '@/data/trip-pacing';
import type { TripCameraPresetId, TripCameraStyle } from '@/data/trip-pacing';

const framingFields = [
    { key: 'zoom', label: 'Closer', tip: 'Zoom: how close the camera is' },
    { key: 'tilt', label: 'Angle', tip: 'Tilt: 0 looks straight down, higher looks toward the horizon' },
    { key: 'bearing', label: 'Rotate', tip: 'Bearing: which way the map is turned' },
] as const;
const timingFields = [
    { key: 'holdSeconds', label: 'Stay here (seconds)', tip: 'Hold: how long the camera stays at this place' },
    { key: 'flightSpeed', label: 'Travel speed (×)', tip: 'Flight speed: above 1 arrives sooner, below 1 takes longer' },
] as const;

type NumberField = (typeof framingFields | typeof timingFields)[number]['key'];
const fieldClass = 'min-h-8 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-1.5 text-sm text-white';

type CameraPanelProps = {
    destinations: Destination[];
    selected?: CameraKeyframe;
    earthZoomOpening: boolean;
    playing: boolean;
    playbackError: boolean;
    onSelect: (id: string) => void;
    onChange: (changes: KeyframeChanges) => void;
    flightLabel?: string;
    flightCount: number;
    allFlightEasing?: CameraEasing;
    onFlightEasing: (easing: CameraEasing, all: boolean) => void;
    onHoldMotion: (motion: HoldMotion) => void;
    onPreviewMotion: (kind: 'flight' | 'hold') => void;
    onPreset: (preset: CameraPresetId) => void;
    onTripPreset: (preset: TripCameraPresetId) => void;
    tripCameraStyle?: TripCameraStyle;
    duration: number;
    durationBounds: { min: number; max: number };
    hasNarration: boolean;
    onDuration: (duration: number) => void;
    onEarthZoom: (enabled: boolean) => void;
    onPlay: () => void;
    onStop: () => void;
    // Inside the Scenes panel's Advanced drawer the visual style cards already
    // pick the trip style, so the drawer shows only the video length here.
    showTripStyles?: boolean;
};

export default function CameraPanel({
    destinations, selected, earthZoomOpening, playing, playbackError, onSelect, onChange, onPreset, onEarthZoom, onPlay, onStop,
    onTripPreset, tripCameraStyle, duration, durationBounds, hasNarration, onDuration,
    flightLabel, flightCount, allFlightEasing, onFlightEasing, onHoldMotion, onPreviewMotion, showTripStyles = true,
}: CameraPanelProps) {
    const [durationDraft, setDurationDraft] = useState<string>();
    const [tripStatus, setTripStatus] = useState('');
    const [preset, setPreset] = useState<CameraPresetId | ''>('');
    const [draft, setDraft] = useState<{ id: string; field: NumberField; value: string }>();
    const index = destinations.findIndex(({ id }) => id === selected?.destinationId);
    const arrowClass = 'grid size-8 shrink-0 place-items-center rounded-md border border-white/15 hover:bg-white/10 disabled:opacity-35';

    function applyTripStyle(id: TripCameraPresetId) {
        setPreset('');
        setDurationDraft(undefined);
        setTripStatus('');
        onTripPreset(id);
    }

    function applyDuration(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (durationDraft === undefined || durationDraft.trim() === '') return;
        const seconds = Number(durationDraft);
        if (!Number.isFinite(seconds) || seconds < durationBounds.min || seconds > durationBounds.max) {
            setTripStatus(`Choose a duration between ${durationBounds.min} and ${durationBounds.max} seconds.`);
            return;
        }
        onDuration(seconds);
        setDurationDraft(undefined);
        setTripStatus(`Trip duration set to ${seconds} seconds.`);
    }

    function numberInput(keyframe: CameraKeyframe, field: NumberField, label: string, className: string) {
        const limits = cameraLimits[field];
        const isDraft = draft?.id === keyframe.destinationId && draft.field === field;

        function commit(value: number) {
            if (isDraft && Number.isFinite(value) && value >= limits.min && (!('max' in limits) || value <= limits.max) && value !== keyframe[field]) {
                setPreset('');
                onChange({ [field]: value });
            }
            setDraft(undefined);
        }

        return (
            <input
                aria-label={label}
                type="number"
                {...limits}
                className={className}
                value={isDraft ? draft.value : Number(keyframe[field].toFixed(2))}
                onChange={(event) => {
                    setDraft({ id: keyframe.destinationId, field, value: event.currentTarget.value });
                }}
                onBlur={(event) => commit(event.currentTarget.valueAsNumber)}
                onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
            />
        );
    }

    return (
        <section aria-label="Camera numbers" className="min-w-0 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="mb-2 font-display text-sm font-semibold">Camera numbers</h2>
            {destinations.length > 1 && (
                <div className="mc-trip-camera">
                    {showTripStyles && <>
                    <h3>Style for the whole video</h3>
                    <p>Pick a starting style. You can still change Closer, Angle, and Rotate at each place.</p>
                    <div className="mc-trip-presets" aria-label="Trip camera presets" role="group">
                        {tripCameraPresets.map(({ id, name, hint }) => {
                            const active = tripCameraStyle?.id === id;
                            return (
                                <button key={id} type="button" disabled={playing} aria-pressed={active}
                                    onClick={() => { if (!active) applyTripStyle(id); }}>
                                    <span className="mc-trip-preset-heading">
                                        <span>{name}</span>
                                        {active && <span className="mc-trip-preset-applied"><Check size={12} aria-hidden="true" /> Applied</span>}
                                    </span>
                                    <small>{hint}</small>
                                </button>
                            );
                        })}
                    </div>
                    {tripCameraStyle?.customizedStops.length ? (
                        <div className="mc-trip-style-edits">
                            <p>{tripCameraStyle.customizedStops.length === 1 ? '1 stop customized' : `${tripCameraStyle.customizedStops.length} stops customized`}.</p>
                            <button type="button" disabled={playing} onClick={() => applyTripStyle(tripCameraStyle.id)} title="Restore preset framing, easing, and timing">Reapply preset</button>
                        </div>
                    ) : null}
                    </>}
                    <form onSubmit={applyDuration}>
                        <label htmlFor="mc-trip-total">Video length (seconds)</label>
                        <div className="mc-trip-duration">
                            <input id="mc-trip-total" type="number" step="any" disabled={playing}
                                min={durationBounds.min} max={durationBounds.max}
                                value={durationDraft ?? Number(duration.toFixed(1))}
                                onChange={(event) => setDurationDraft(event.currentTarget.value)} />
                            <button type="submit" disabled={playing || durationDraft === undefined}>Apply</button>
                        </div>
                    </form>
                    <p>Range: {durationBounds.min}–{durationBounds.max} s. {hasNarration ? 'Audio and text cues keep their timestamps.' : 'Flight times and holds rebalance together.'}</p>
                    {tripStatus && <p role="status">{tripStatus}</p>}
                </div>
            )}
            <fieldset disabled={playing} className="min-w-0 space-y-3 disabled:opacity-60">
                <label className="grid gap-1 text-xs font-medium" title="Camera preset: sets framing and timing for every place">
                    Preset for all places
                    <select
                        className={fieldClass}
                        value={preset}
                        disabled={!selected}
                        onChange={(event) => {
                            const id = event.currentTarget.value as CameraPresetId;
                            setPreset(id);
                            onPreset(id);
                        }}
                    >
                        <option value="" disabled>Choose a preset</option>
                        {cameraPresets.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </select>
                </label>
                {selected ? (
                    <>
                        <div>
                            <label htmlFor="camera-stop" className="mb-1 block text-xs font-medium">Place</label>
                            <div className="mc-sidebar-picker-stepper">
                                <button type="button" aria-label="Previous place" className={arrowClass} disabled={index <= 0} onClick={() => onSelect(destinations[index - 1].id)}>
                                    <ChevronLeft size={17} aria-hidden="true" />
                                </button>
                                <select
                                    id="camera-stop"
                                    className={`${fieldClass} w-full`}
                                    value={selected.destinationId}
                                    onChange={(event) => onSelect(event.currentTarget.value)}
                                >
                                    {destinations.map(({ id, name }, index) => <option key={id} value={id}>{index + 1}. {name}</option>)}
                                </select>
                                <button type="button" aria-label="Next place" className={arrowClass} disabled={index >= destinations.length - 1} onClick={() => onSelect(destinations[index + 1].id)}>
                                    <ChevronRight size={17} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                        {tripCameraStyle?.customizedStops.includes(selected.destinationId) && <p className="mc-trip-stop-custom">This place has custom camera settings.</p>}
                        {framingFields.map(({ key, label, tip }) => (
                            <div key={key} className="mc-camera-range" title={tip}>
                                <span className="text-xs font-medium">{label}</span>
                                <input
                                    aria-label={`${label} slider`}
                                    type="range"
                                    {...cameraLimits[key]}
                                    className="min-w-0 accent-teal-400"
                                    value={selected[key]}
                                    onChange={(event) => {
                                        setPreset('');
                                        setDraft(undefined);
                                        onChange({ [key]: event.currentTarget.valueAsNumber });
                                    }}
                                />
                                {numberInput(selected, key, label, fieldClass)}
                            </div>
                        ))}
                        <div className="grid grid-cols-2 gap-2">
                            {timingFields.map(({ key, label, tip }) => (
                                <label key={key} title={tip} className="grid min-w-0 gap-1 text-xs font-medium">
                                    {label}
                                    {numberInput(selected, key, label, `${fieldClass} w-full`)}
                                </label>
                            ))}
                        </div>
                        <EasingPicker
                            value={selected.easing}
                            allValue={allFlightEasing}
                            flightLabel={flightLabel}
                            count={flightCount}
                            onChange={(easing, all) => { setPreset(''); onFlightEasing(easing, all); }}
                            onPreview={() => onPreviewMotion('flight')}
                        />
                        <fieldset className="mc-camera-motion">
                            <legend>Movement while staying</legend>
                            <label htmlFor="mc-hold-motion">Movement</label>
                            <select id="mc-hold-motion" className={`${fieldClass} w-full`}
                                value={selected.holdMotion ?? 'none'}
                                onChange={(event) => onHoldMotion(event.currentTarget.value as HoldMotion)}>
                                {holdMotions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                            </select>
                            <p>{selected.holdSeconds > 0
                                ? holdMotions.find(({ id }) => id === (selected.holdMotion ?? 'none'))?.hint
                                : 'Set Stay here above zero to preview the movement.'}</p>
                            <button type="button" className="mc-motion-preview" disabled={selected.holdSeconds <= 0} onClick={() => onPreviewMotion('hold')}>
                                <Play size={14} aria-hidden="true" /> Preview movement
                            </button>
                        </fieldset>
                    </>
                ) : (
                    <p className="text-sm text-slate-300">Add a place to set up its camera.</p>
                )}
                <label className="flex min-h-9 items-center gap-2 text-xs font-medium">
                    <input type="checkbox" disabled={!selected} className="size-4 accent-teal-400" checked={earthZoomOpening} onChange={(event) => onEarthZoom(event.currentTarget.checked)} />
                    Start from space (zoom in from the globe)
                </label>
            </fieldset>
            <div className="mt-3 flex gap-2">
                <button
                    type="button"
                    disabled={!selected || playing}
                    onClick={onPlay}
                    className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-teal-600 px-2 text-sm font-semibold text-white hover:bg-teal-500 disabled:opacity-40"
                >
                    <Play size={15} aria-hidden="true" />
                    Play
                </button>
                <button
                    type="button"
                    disabled={!playing}
                    onClick={onStop}
                    className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-white/15 px-2 text-sm font-medium hover:bg-white/10 disabled:opacity-40"
                >
                    <Square size={14} aria-hidden="true" />
                    Stop
                </button>
            </div>
            {playbackError && <p role="status" className="mt-2 text-xs text-amber-200">Camera playback could not finish. Try Play again.</p>}
        </section>
    );
}
