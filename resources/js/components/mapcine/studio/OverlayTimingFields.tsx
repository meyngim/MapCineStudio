import { changeOverlayTiming } from '@/data/timeline';
import type { OverlayTiming } from '@/types/project';

export default function OverlayTimingFields({ timing, onChange }: {
    timing: OverlayTiming;
    onChange: (timing: OverlayTiming) => void;
}) {
    return (
        <div className="grid grid-cols-2 gap-2">
            {(['startSeconds', 'endSeconds'] as const).map((edge) => (
                <label key={edge} className="grid gap-1 text-xs font-medium">
                    {edge === 'startSeconds' ? 'Start (s)' : 'End (s)'}
                    <input
                        type="number" min={edge === 'startSeconds' ? 0 : timing.startSeconds}
                        max={edge === 'startSeconds' ? timing.endSeconds : undefined} step="any"
                        key={timing[edge]} defaultValue={Number(timing[edge].toPrecision(10))}
                        className="min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm"
                        onBlur={(event) => {
                            const input = event.currentTarget;
                            const next = changeOverlayTiming(timing, edge, input.valueAsNumber);
                            input.value = String(Number(next[edge].toPrecision(10)));
                            if (next[edge] !== timing[edge]) onChange(next);
                        }}
                        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                    />
                </label>
            ))}
        </div>
    );
}
