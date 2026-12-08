import type { ReactNode } from 'react';

type BlogHeroProps = {
    eyebrow: string;
    title: string;
    description: string;
    meta?: ReactNode;
};

/**
 * Dark teal hero used on both blog pages, so the fixed header stays
 * readable light-on-dark before the user scrolls, like the homepage hero.
 */
export default function BlogHero({ eyebrow, title, description, meta }: BlogHeroProps) {
    return (
        <section className="relative overflow-hidden bg-[#0D1512] pt-28 pb-14 sm:pt-32">
            <div
                className="pointer-events-none absolute inset-0"
                aria-hidden="true"
                style={{
                    background:
                        'radial-gradient(600px 300px at 80% 10%, rgba(20,184,166,0.22), transparent 60%), radial-gradient(500px 300px at 10% 90%, rgba(34,211,238,0.12), transparent 60%)',
                }}
            />
            <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="max-w-3xl">
                    <p className="text-sm font-semibold tracking-widest text-teal-400 uppercase">{eyebrow}</p>
                    <h1 className="font-display mt-4 text-4xl leading-[1.05] font-extrabold tracking-tight break-words text-white sm:text-5xl">
                        {title}
                    </h1>
                    <p className="mt-5 text-lg leading-relaxed text-slate-300">{description}</p>
                    {meta ? <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-300">{meta}</div> : null}
                </div>
            </div>
        </section>
    );
}
