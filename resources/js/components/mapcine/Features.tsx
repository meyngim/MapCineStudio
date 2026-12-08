import { featureGroups } from '@/data/homepage';
import SectionHeading from './SectionHeading';

export default function Features() {
    return (
        <section id="features" className="bg-slate-50 py-20 sm:py-24 dark:bg-[#12211C]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    eyebrow="Features"
                    title="The complete toolkit for animated maps"
                    description="Everything a creator needs lives in one simple editor, from the first camera preset to the final export."
                />
                {featureGroups.map((group) => (
                    <div key={group.title} className="mb-14 last:mb-0">
                        <div className="mb-6 max-w-2xl">
                            <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                                {group.title}
                            </h3>
                            <p className="mt-2 text-slate-600 dark:text-slate-300">{group.description}</p>
                        </div>
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {group.features.map((feature) => (
                                <article
                                    key={feature.title}
                                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-white/5"
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                                        <feature.icon className="h-5 w-5" />
                                    </span>
                                    <h4 className="font-display mt-4 font-bold text-slate-900 dark:text-white">{feature.title}</h4>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                        {feature.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
