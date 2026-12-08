type SectionHeadingProps = {
    eyebrow: string;
    title: string;
    description?: string;
};

export default function SectionHeading({ eyebrow, title, description }: SectionHeadingProps) {
    return (
        <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-3 text-sm font-semibold tracking-widest text-teal-600 uppercase dark:text-teal-400">{eyebrow}</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {title}
            </h2>
            {description ? <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">{description}</p> : null}
        </div>
    );
}
