import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { FlowArrow } from '@/types/project';
import StoryColorField from './StoryColorField';

const action = 'inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-white/15 px-2 text-xs font-medium hover:bg-white/10 aria-pressed:border-teal-400 aria-pressed:bg-teal-400/10';

export default function FlowArrowPanel({ arrow, onAdd, onRemove, onChange }: {
    arrow?: FlowArrow;
    onAdd: () => void;
    onRemove: () => void;
    onChange: (changes: Partial<FlowArrow>) => void;
}) {
    return (
        <section aria-label="Flow arrow" className="grid min-w-0 gap-3 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold">Flow arrow</h2>
                <button type="button" className={action} onClick={arrow ? onRemove : onAdd}>{arrow ? 'Remove arrow' : 'Add flow arrow'}</button>
            </div>
            {arrow && (
                <>
                    <div role="group" aria-label="Arrow direction" className="grid grid-cols-2 gap-2">
                        <button type="button" className={action} aria-pressed={arrow.direction === 'forward'} onClick={() => onChange({ direction: 'forward' })}>
                            <ArrowRight size={13} aria-hidden="true" /> Forward
                        </button>
                        <button type="button" className={action} aria-pressed={arrow.direction === 'reverse'} onClick={() => onChange({ direction: 'reverse' })}>
                            <ArrowLeft size={13} aria-hidden="true" /> Reverse
                        </button>
                    </div>
                    <label className="grid gap-1 text-xs">Arrow speed · {arrow.speed}×
                        <input aria-label="Arrow speed" type="range" min={0.25} max={4} step={0.25} className="w-full accent-teal-400"
                            value={arrow.speed} onChange={(event) => onChange({ speed: event.target.valueAsNumber })} />
                    </label>
                    <label className="grid gap-1 text-xs">Dash count · {arrow.count}
                        <input aria-label="Dash count" type="range" min={1} max={5} className="w-full accent-teal-400"
                            value={arrow.count} onChange={(event) => onChange({ count: event.target.valueAsNumber })} />
                    </label>
                    <StoryColorField label="Arrow color" color={arrow.color} onChange={(color) => onChange({ color })} />
                    <label className="flex min-h-8 items-center gap-2 text-xs">
                        <input type="checkbox" checked={arrow.pulse} className="size-4 accent-teal-400" onChange={(event) => onChange({ pulse: event.target.checked })} />
                        Pulse
                    </label>
                </>
            )}
        </section>
    );
}
