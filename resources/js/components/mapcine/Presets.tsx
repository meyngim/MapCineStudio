import { cameraPresets, heroCities, heroRoute, heroSecondaryRoute } from '@/data/homepage';
import type { CameraPreset } from '@/data/homepage';
import MapMock from './MapMock';
import SectionHeading from './SectionHeading';

type PresetsProps = {
    activePreset: CameraPreset;
    onPresetChange: (preset: CameraPreset) => void;
};

export default function Presets({ activePreset, onPresetChange }: PresetsProps) {
    return (
        <section id="presets" className="bg-slate-50 py-20 sm:py-24 dark:bg-[#12211C]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    eyebrow="Camera presets"
                    title="Six moves, one click each"
                    description="Every preset is a set of keyframes you can try instantly, then edit. Pick one and watch the preview change."
                />
                <div className="grid gap-8 lg:grid-cols-5">
                    <div className="flex flex-col gap-3 lg:col-span-2" role="tablist" aria-label="Camera presets">
                        {cameraPresets.map((preset) => {
                            const isActive = preset.id === activePreset.id;
                            return (
                                <button
                                    key={preset.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    onClick={() => onPresetChange(preset)}
                                    className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
                                        isActive
                                            ? 'border-teal-500 bg-white shadow-md ring-1 ring-teal-500 dark:bg-white/10'
                                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20'
                                    }`}
                                >
                                    <span
                                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                                            isActive
                                                ? 'bg-teal-600 text-white'
                                                : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                                        }`}
                                    >
                                        <preset.icon className="h-5 w-5" />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="font-display block font-bold text-slate-900 dark:text-white">
                                            {preset.name}
                                        </span>
                                        <span className="block truncate text-sm text-slate-600 dark:text-slate-300">
                                            {preset.bestFor}
                                        </span>
                                    </span>
                                    <span className="ml-auto shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                        {preset.duration}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <div className="lg:col-span-3">
                        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12211C] shadow-xl">
                            <MapMock
                                key={activePreset.id}
                                route={heroRoute}
                                secondaryRoute={heroSecondaryRoute}
                                cities={heroCities}
                                duration={activePreset.seconds}
                                uid="presets"
                                className="aspect-[8/5] w-full"
                            />
                        </div>
                        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-white/5">
                            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">{activePreset.name}</h3>
                            <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-300">
                                {activePreset.description}
                            </p>
                            <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm sm:grid-cols-3 dark:border-white/10">
                                <div className="min-w-0">
                                    <dt className="font-medium text-slate-500 dark:text-slate-400">Duration</dt>
                                    <dd className="font-display mt-1 font-bold break-words text-slate-900 dark:text-white">
                                        {activePreset.duration}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="font-medium text-slate-500 dark:text-slate-400">Easing</dt>
                                    <dd className="font-display mt-1 font-bold break-words text-slate-900 dark:text-white">
                                        {activePreset.easing}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="font-medium text-slate-500 dark:text-slate-400">Best for</dt>
                                    <dd className="font-display mt-1 font-bold break-words text-slate-900 dark:text-white">
                                        {activePreset.bestFor}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
