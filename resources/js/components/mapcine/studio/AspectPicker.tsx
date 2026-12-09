import { aspectRatios } from '@/data/map';

type AspectPickerProps = {
    value: string;
    onChange: (value: (typeof aspectRatios)[number]) => void;
};

// The aspect ratio picker, shown as cards inside the floating toolbar's
// popover: a shape, a name, and the ratio for each option.
export default function AspectPicker({ value, onChange }: AspectPickerProps) {
    return (
        <div>
            <p className="text-xs font-semibold tracking-wider text-white/50 uppercase">Aspect ratio</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
                {aspectRatios.map((aspect) => {
                    const selected = value === aspect.label;
                    return (
                        <button
                            key={aspect.label}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => onChange(aspect)}
                            className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-3 transition ${selected
                                ? 'border-teal-400 bg-teal-400/15 text-teal-200'
                                : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'}`}
                        >
                            <span className="grid h-8 w-10 place-items-center" aria-hidden="true">
                                <span
                                    className="rounded-[3px] border-2 border-current"
                                    style={{
                                        width: (aspect.width / Math.max(aspect.width, aspect.height)) * 30,
                                        height: (aspect.height / Math.max(aspect.width, aspect.height)) * 30,
                                    }}
                                />
                            </span>
                            <span className="text-sm font-medium">{aspect.name}</span>
                            <span className="text-xs text-white/50">{aspect.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
