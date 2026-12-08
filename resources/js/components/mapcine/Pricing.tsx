import { Link } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { pricingTiers } from '@/data/homepage';
import SectionHeading from './SectionHeading';

export default function Pricing() {
    return (
        <section id="pricing" className="bg-white py-20 sm:py-24 dark:bg-[#0D1512]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    eyebrow="Pricing"
                    title="Free to start, Pro is coming soon"
                    description="The Free plan is the full product for now. Pro arrives later, and there is no payment yet."
                />
                <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
                    {pricingTiers.map((tier) => (
                        <div
                            key={tier.name}
                            className={`relative rounded-3xl border p-8 ${
                                tier.highlighted
                                    ? 'border-teal-900 bg-[#0D1512] text-white shadow-2xl dark:border-teal-500 dark:bg-[#12211C]'
                                    : 'border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5'
                            }`}
                        >
                            {tier.comingSoon ? (
                                <span className="absolute -top-3 right-6 rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white shadow-lg">
                                    Coming soon
                                </span>
                            ) : null}
                            <h3 className="font-display text-lg font-bold">{tier.name}</h3>
                            <p className="mt-1 text-sm opacity-80">{tier.tagline}</p>
                            <p className="mt-5">
                                <span className="font-display text-4xl font-extrabold tracking-tight">{tier.price}</span>
                                {tier.period ? <span className="ml-2 text-sm opacity-70">{tier.period}</span> : null}
                            </p>
                            <ul className="mt-7 flex flex-col gap-3 text-sm">
                                {tier.features.map((feature) => (
                                    <li key={feature} className="flex items-start gap-2.5">
                                        <Check
                                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                                                tier.highlighted ? 'text-teal-400' : 'text-teal-600'
                                            }`}
                                        />
                                        <span className={tier.highlighted ? 'text-slate-200' : 'text-slate-600 dark:text-slate-300'}>
                                            {feature}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            {tier.comingSoon ? (
                                <span className="mt-8 block cursor-not-allowed rounded-full border border-white/25 px-6 py-3 text-center text-sm font-semibold text-white/80">
                                    {tier.cta} · no payment yet
                                </span>
                            ) : (
                                <Link
                                    href="/studio"
                                    className="mt-8 block rounded-full bg-teal-600 px-6 py-3 text-center text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700"
                                >
                                    {tier.cta}
                                </Link>
                            )}
                        </div>
                    ))}
                </div>
                <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Free and Pro are defined on this page for now. The studio itself has no plan limits yet, we are
                    building every feature to work well first.
                </p>
            </div>
        </section>
    );
}
