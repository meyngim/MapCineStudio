import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Clapperboard, Construction } from 'lucide-react';

/** Placeholder page only. The real studio editor is the next build step. */
export default function Studio() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center dark:bg-[#0D1512]">
            <Head title="Studio" />
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-500/30">
                <Clapperboard className="h-7 w-7" />
            </span>
            <h1 className="font-display mt-6 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                The MapCine studio is coming next
            </h1>
            <p className="mt-4 flex max-w-md items-center justify-center gap-2 text-lg text-slate-600 dark:text-slate-300">
                <Construction className="h-5 w-5 shrink-0 text-teal-600 dark:text-teal-400" />
                Camera presets, keyframes, and the multi-track timeline are the next thing we build.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to homepage
                </Link>
                <a
                    href="/#templates"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10"
                >
                    See templates
                </a>
            </div>
        </div>
    );
}
