import { Link } from '@inertiajs/react';
import { ArrowRight, Clock, Plus } from 'lucide-react';
import { templates } from '@/data/homepage';
import MapMock from './MapMock';
import SectionHeading from './SectionHeading';

export default function Templates() {
    return (
        <section id="templates" className="bg-white py-20 sm:py-24 dark:bg-[#0D1512]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    eyebrow="Templates"
                    title="Start from a story, not a blank map"
                    description="Pick a template, swap in your places and numbers, and export. Every template is fully editable."
                />
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {templates.map((template) => (
                        <article
                            key={template.id}
                            className="group min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-lg dark:border-white/10 dark:bg-white/5"
                        >
                            <div className="relative">
                                <MapMock
                                    route={template.route}
                                    secondaryRoute={template.secondaryRoute}
                                    cities={template.cities}
                                    animated={!template.comingSoon}
                                    showLabels={false}
                                    uid={template.id}
                                    className="aspect-[8/5] w-full"
                                />
                                <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
                                    {template.tag}
                                </span>
                                {template.comingSoon ? (
                                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white">
                                        <Clock className="h-3 w-3" />
                                        Coming in v2
                                    </span>
                                ) : null}
                            </div>
                            <div className="p-6">
                                <div className="flex items-start justify-between gap-3">
                                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{template.title}</h3>
                                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                        {template.duration}
                                    </span>
                                </div>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                    {template.description}
                                </p>
                                {template.comingSoon ? (
                                    <span className="mt-5 inline-flex cursor-not-allowed items-center gap-2 text-sm font-semibold text-slate-400">
                                        <Clock className="h-4 w-4" />
                                        Arriving with 3D city in v2
                                    </span>
                                ) : (
                                    <Link
                                        href="/studio"
                                        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-teal-600 transition-colors hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                                    >
                                        Use template
                                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                                    </Link>
                                )}
                            </div>
                        </article>
                    ))}
                    <Link
                        href="/studio"
                        className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition-colors hover:border-teal-500 hover:bg-teal-50 dark:border-white/15 dark:bg-white/5 dark:hover:bg-teal-500/10"
                    >
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-600 text-white shadow-lg shadow-teal-500/30">
                            <Plus className="h-6 w-6" />
                        </span>
                        <span className="font-display text-lg font-bold text-slate-900 dark:text-white">Start from a blank map</span>
                        <span className="text-sm text-slate-600 dark:text-slate-300">
                            Add your own places, camera, and story from scratch.
                        </span>
                    </Link>
                </div>
            </div>
        </section>
    );
}
