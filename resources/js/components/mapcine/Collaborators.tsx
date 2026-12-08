import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { collaboratorGroups } from '@/data/homepage';

/**
 * Honest social proof strip. MapCine is new and has no corporate
 * collaborators yet, so this names the kinds of teams it is built for
 * and the one real team behind it, Poipet Insider. No fake logos.
 */
export default function Collaborators() {
    return (
        <section className="border-b border-slate-200 bg-white py-12 dark:border-white/10 dark:bg-[#0D1512]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <p className="text-center text-sm font-semibold tracking-widest text-slate-500 uppercase dark:text-slate-400">
                    Built for storytellers at
                </p>
                <p className="mx-auto mt-3 max-w-2xl text-center text-base leading-relaxed text-slate-600 dark:text-slate-300">
                    MapCine is made for the teams who tell stories with maps, from newsrooms to classrooms.
                </p>
                <div className="mt-8 flex flex-col items-center gap-6 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-10">
                    <div className="text-center sm:text-left">
                        <p className="font-display text-xl leading-none font-extrabold tracking-tight text-slate-900 dark:text-white">
                            POIPET <span className="text-teal-600 dark:text-teal-400">INSIDER</span>
                        </p>
                        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            Business and economics video media from Cambodia, the team MapCine was first built for.
                        </p>
                    </div>
                    <span
                        className="hidden h-10 w-px bg-slate-200 sm:block dark:bg-white/10"
                        aria-hidden="true"
                    />
                    <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                        {collaboratorGroups.map((group) => (
                            <li
                                key={group}
                                className="text-sm font-bold tracking-widest text-slate-400 uppercase dark:text-slate-500"
                            >
                                {group}
                            </li>
                        ))}
                    </ul>
                </div>
                <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Your team could be next,{' '}
                    <Link
                        href="/studio"
                        className="inline-flex items-center gap-1 font-semibold text-teal-600 transition-colors hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                    >
                        start creating free
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                </p>
            </div>
        </section>
    );
}
