import { Link } from '@inertiajs/react';
import { ArrowRight, Check, Play, Sparkles } from 'lucide-react';
import { cameraPresets, heroCities, heroRoute, heroSecondaryRoute } from '@/data/homepage';
import type { CameraPreset } from '@/data/homepage';
import MapMock from './MapMock';

type HeroProps = {
    activePreset: CameraPreset;
    onPresetChange: (preset: CameraPreset) => void;
};

export default function Hero({ activePreset, onPresetChange }: HeroProps) {
    return (
        <section className="relative overflow-hidden bg-[#0D1512] pt-28 pb-16 sm:pt-32 lg:pb-24">
            <div
                className="pointer-events-none absolute inset-0"
                aria-hidden="true"
                style={{
                    background:
                        'radial-gradient(600px 300px at 80% 10%, rgba(20,184,166,0.22), transparent 60%), radial-gradient(500px 300px at 10% 90%, rgba(34,211,238,0.12), transparent 60%)',
                }}
            />
            <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
                <div>
                    <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold tracking-widest text-teal-300 uppercase">
                        <Sparkles className="h-3.5 w-3.5" />
                        Map animation studio
                    </p>
                    <h1 className="font-display mt-6 text-4xl leading-[1.05] font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                        Tell any story <span className="font-fraunces italic text-teal-400">on a map</span>, in minutes.
                    </h1>
                    <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
                        Cinematic map animation without After Effects or Blender. Pick your places, design the camera
                        with presets and keyframes, and export a clean MP4, from a news locator to a trade flow from
                        Phnom Penh to Beijing.
                    </p>
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <Link
                            href="/studio"
                            className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700"
                        >
                            Start creating free
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                        <a
                            href="/#templates"
                            className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                        >
                            <Play className="h-4 w-4" />
                            See templates
                        </a>
                    </div>
                    <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
                        {['No sign-up to try', 'Unlimited 1080p exports', '16:9 and 9:16'].map((item) => (
                            <li key={item} className="flex items-center gap-2">
                                <Check className="h-4 w-4 text-teal-400" />
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>

                <div>
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12211C] shadow-2xl shadow-black/40">
                        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                            <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                                <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
                                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                                <span className="ml-2 text-xs font-medium text-slate-300">Untitled map · 1080p</span>
                            </div>
                            <span className="rounded-full bg-teal-500/15 px-2.5 py-1 text-xs font-semibold text-teal-300">
                                {activePreset.name}
                            </span>
                        </div>
                        <MapMock
                            key={activePreset.id}
                            route={heroRoute}
                            secondaryRoute={heroSecondaryRoute}
                            cities={heroCities}
                            duration={activePreset.seconds}
                            uid="hero"
                            className="aspect-[8/5] w-full"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-xs text-slate-300">
                            <span>
                                <span className="font-semibold text-white">{activePreset.name}</span>
                                {' · '}
                                {activePreset.duration} · {activePreset.easing}
                            </span>
                            <span className="rounded-full bg-white/10 px-2.5 py-1 font-medium">16:9 · 9:16</span>
                        </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2" aria-label="Camera presets">
                        {cameraPresets.map((preset) => (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => onPresetChange(preset)}
                                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                    preset.id === activePreset.id
                                        ? 'bg-teal-600 text-white shadow-lg shadow-teal-500/30'
                                        : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                                }`}
                            >
                                {preset.name}
                            </button>
                        ))}
                    </div>
                    <p className="mt-3 text-sm text-slate-400">Try a preset, the preview above plays it live.</p>
                </div>
            </div>
        </section>
    );
}
