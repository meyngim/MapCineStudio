import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { faqs } from '@/data/homepage';
import SectionHeading from './SectionHeading';

export default function Faq() {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    return (
        <section id="faq" className="bg-slate-50 py-20 sm:py-24 dark:bg-[#12211C]">
            <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
                <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
                <div className="flex flex-col gap-3">
                    {faqs.map((faq, index) => {
                        const open = openIndex === index;
                        return (
                            <div
                                key={faq.q}
                                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5"
                            >
                                <button
                                    type="button"
                                    onClick={() => setOpenIndex(open ? null : index)}
                                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                                    aria-expanded={open}
                                >
                                    <span className="min-w-0 font-semibold break-words text-slate-900 dark:text-white">{faq.q}</span>
                                    <ChevronDown
                                        className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-300 dark:text-slate-400 ${
                                            open ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>
                                {open ? (
                                    <p className="px-6 pb-6 leading-relaxed text-slate-600 dark:text-slate-300">
                                        {faq.a}
                                    </p>
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
