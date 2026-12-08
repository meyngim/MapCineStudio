import { useCases } from '@/data/homepage';

export default function UseCases() {
    return (
        <section className="border-b border-slate-200 bg-white py-12 dark:border-white/10 dark:bg-[#0D1512]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <p className="mb-8 text-center text-sm font-semibold tracking-widest text-slate-500 uppercase dark:text-slate-400">
                    Made for every kind of map story
                </p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {useCases.map((useCase) => (
                        <div
                            key={useCase.label}
                            className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-white/10 dark:bg-white/5"
                        >
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0D1512] text-teal-400 dark:bg-white/10">
                                <useCase.icon className="h-5 w-5" />
                            </span>
                            <div>
                                <h3 className="font-display font-semibold text-slate-900 dark:text-white">{useCase.label}</h3>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{useCase.blurb}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
