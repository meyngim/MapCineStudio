import { steps } from '@/data/homepage';
import SectionHeading from './SectionHeading';

export default function HowItWorks() {
    return (
        <section id="how-it-works" className="bg-white py-20 sm:py-24 dark:bg-[#0D1512]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    eyebrow="How it works"
                    title="From an idea to a finished map video in three steps"
                    description="No timeline in After Effects, no keyframes in Blender. Just places, camera, and export."
                />
                <div className="grid gap-6 md:grid-cols-3">
                    {steps.map((step) => (
                        <div
                            key={step.step}
                            className="relative rounded-2xl border border-slate-200 bg-slate-50 p-8 dark:border-white/10 dark:bg-white/5"
                        >
                            <span className="font-display absolute top-6 right-6 text-5xl font-extrabold text-slate-200 dark:text-white/10">
                                {step.step}
                            </span>
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white shadow-lg shadow-teal-500/30">
                                <step.icon className="h-6 w-6" />
                            </span>
                            <h3 className="font-display mt-5 text-xl font-bold text-slate-900 dark:text-white">{step.title}</h3>
                            <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-300">{step.description}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
