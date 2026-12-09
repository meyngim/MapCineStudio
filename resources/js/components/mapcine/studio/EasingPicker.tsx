import { cameraEasings } from '@/data/camera-presets';
import type { CameraEasing } from '@/types/project';

const curves = (Object.keys(cameraEasings) as CameraEasing[]).map((name) => ({
    name,
    points: Array.from({ length: 25 }, (_, index) => {
        const time = index / 24;
        return `${2 + 28 * time},${22 - 20 * cameraEasings[name](time)}`;
    }).join(' '),
}));

type EasingPickerProps = { value: CameraEasing; onChange: (easing: CameraEasing) => void };

export default function EasingPicker({ value, onChange }: EasingPickerProps) {
    return (
        <fieldset className="min-w-0">
            <legend className="mb-1.5 text-xs font-medium">Flight easing</legend>
            <div className="mc-sidebar-icon-grid">
                {curves.map(({ name, points }) => (
                    <button
                        key={name}
                        type="button"
                        aria-pressed={value === name}
                        onClick={() => onChange(name)}
                        className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-md border border-white/15 bg-[#0D1512] min-h-14 p-1.5 text-center text-xs hover:bg-white/10 aria-pressed:border-teal-400 aria-pressed:bg-teal-400/15 aria-pressed:text-teal-200"
                    >
                        <svg viewBox="0 0 32 24" className="h-6 w-8" aria-hidden="true">
                            <path d="M2 2v20h28" fill="none" stroke="currentColor" strokeOpacity="0.35" />
                            <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                        </svg>
                        {name}
                    </button>
                ))}
            </div>
        </fieldset>
    );
}
