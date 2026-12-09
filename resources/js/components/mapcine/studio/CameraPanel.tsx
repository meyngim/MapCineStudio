import { ChevronLeft, ChevronRight, Play, Square } from 'lucide-react';
import { useState } from 'react';
import { cameraLimits, cameraPresets } from '@/data/camera-presets';
import type { CameraPresetId } from '@/data/camera-presets';
import type { CameraKeyframe, Destination, KeyframeChanges } from '@/types/project';
import EasingPicker from './EasingPicker';

const framingFields = [
    { key: 'zoom', label: 'Zoom' },
    { key: 'tilt', label: 'Tilt' },
    { key: 'bearing', label: 'Bearing' },
] as const;
const timingFields = [
    { key: 'holdSeconds', label: 'Hold (s)' },
    { key: 'flightSpeed', label: 'Flight speed (×)' },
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
    onPreset: (preset: CameraPresetId) => void;
    onEarthZoom: (enabled: boolean) => void;
    onPlay: () => void;
    onStop: () => void;
};

export default function CameraPanel({
    destinations, selected, earthZoomOpening, playing, playbackError, onSelect, onChange, onPreset, onEarthZoom, onPlay, onStop,
}: CameraPanelProps) {
    const [preset, setPreset] = useState<CameraPresetId | ''>('');
    const [draft, setDraft] = useState<{ id: string; field: NumberField; value: string }>();
    const index = destinations.findIndex(({ id }) => id === selected?.destinationId);
    const arrowClass = 'grid size-8 shrink-0 place-items-center rounded-md border border-white/15 hover:bg-white/10 disabled:opacity-35';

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
        <section aria-label="Camera keyframes" className="min-w-0 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="mb-2 font-display text-sm font-semibold">Camera</h2>
            <fieldset disabled={playing} className="min-w-0 space-y-3 disabled:opacity-60">
                <label className="grid gap-1 text-xs font-medium">
                    Camera preset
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
                            <label htmlFor="camera-stop" className="mb-1 block text-xs font-medium">Stop</label>
                            <div className="mc-sidebar-picker-stepper">
                                <button type="button" aria-label="Previous stop" className={arrowClass} disabled={index <= 0} onClick={() => onSelect(destinations[index - 1].id)}>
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
                                <button type="button" aria-label="Next stop" className={arrowClass} disabled={index >= destinations.length - 1} onClick={() => onSelect(destinations[index + 1].id)}>
                                    <ChevronRight size={17} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                        {framingFields.map(({ key, label }) => (
                            <div key={key} className="mc-camera-range">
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
                            {timingFields.map(({ key, label }) => (
                                <label key={key} className="grid min-w-0 gap-1 text-xs font-medium">
                                    {label}
                                    {numberInput(selected, key, label, `${fieldClass} w-full`)}
                                </label>
                            ))}
                        </div>
                        <EasingPicker value={selected.easing} onChange={(easing) => { setPreset(''); onChange({ easing }); }} />
                    </>
                ) : (
                    <p className="text-sm text-slate-300">Add a destination to frame your first stop.</p>
                )}
                <label className="flex min-h-9 items-center gap-2 text-xs font-medium">
                    <input type="checkbox" disabled={!selected} className="size-4 accent-teal-400" checked={earthZoomOpening} onChange={(event) => onEarthZoom(event.currentTarget.checked)} />
                    Earth zoom opening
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
