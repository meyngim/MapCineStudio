import { Check, Play } from 'lucide-react';
import { useState } from 'react';
import { cameraEasings } from '@/data/camera-presets';
import { cinematicTravelProgress } from '@/data/flight-math';
import type { CameraEasing } from '@/types/project';

const curves = (Object.keys(cameraEasings) as CameraEasing[]).map((name) => {
    const profile = name === 'Smooth' ? 'cinematic' : name === 'Glide' ? 'glide' : name === 'Atlas' ? 'atlas' : undefined;
    return {
        name,
        points: Array.from({ length: 25 }, (_, index) => {
            const time = index / 24;
            const progress = profile ? cinematicTravelProgress(profile, time) : cameraEasings[name](time);
            return `${2 + 28 * time},${22 - 20 * progress}`;
        }).join(' '),
    };
});

type EasingPickerProps = {
    value: CameraEasing;
    allValue?: CameraEasing;
    flightLabel?: string;
    count: number;
    onChange: (easing: CameraEasing, all: boolean) => void;
    onPreview: () => void;
};

export default function EasingPicker({ value, allValue, flightLabel, count, onChange, onPreview }: EasingPickerProps) {
    const [all, setAll] = useState(false);
    const selected = all ? allValue : flightLabel ? value : undefined;

    return (
        <fieldset className="mc-camera-motion min-w-0">
            <legend>Motion feel</legend>
            <p>{flightLabel ?? 'No travel into this place. Turn on "Start from space" to give the first place an opening.'}</p>
            {count > 0 && (
                <>
                    <div className="mc-easing-scope" role="group" aria-label="Motion feel scope">
                        <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>Just this trip</button>
                        <button type="button" aria-pressed={all} onClick={() => setAll(true)}>Every trip ({count})</button>
                    </div>
                    {(all || flightLabel) && (
                        <>
                            <div className="mc-sidebar-icon-grid mc-easing-options">
                                {curves.map(({ name, points }) => (
                                    <button
                                        key={name}
                                        type="button"
                                        aria-pressed={selected === name}
                                        className="mc-easing-option"
                                        onClick={() => onChange(name, all)}
                                    >
                                        {selected === name && <Check className="mc-easing-check" size={12} aria-hidden="true" />}
                                        <svg viewBox="0 0 32 24" className="h-6 w-8" aria-hidden="true">
                                            <path d="M2 2v20h28" fill="none" stroke="currentColor" strokeOpacity="0.35" />
                                            <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                                        </svg>
                                        {name}
                                    </button>
                                ))}
                            </div>
                            <p role="status">{all ? (allValue ? `${allValue} on all ${count} ${count === 1 ? 'flight' : 'flights'}.` : 'Flights currently use different easings.') : `${value} on this flight.`}</p>
                        </>
                    )}
                </>
            )}
            <button type="button" className="mc-motion-preview" disabled={!flightLabel} onClick={onPreview}>
                <Play size={14} aria-hidden="true" /> Preview flight
            </button>
        </fieldset>
    );
}
