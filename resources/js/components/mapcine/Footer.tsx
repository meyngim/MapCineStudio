import { Link } from '@inertiajs/react';
import { ArrowRight, Clapperboard } from 'lucide-react';
import { dashboard, login, register } from '@/routes';
import { footerProductLinks } from '@/data/homepage';

export default function Footer() {
    return (
        <footer className="bg-[#0D1512] text-white">
            <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
                <div className="rounded-3xl border border-white/10 bg-white/5 px-8 py-12 text-center sm:px-12">
                    <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                        Ready to tell your story <span className="text-teal-400">on a map</span>?
                    </h2>
                    <p className="mx-auto mt-4 max-w-xl text-lg text-slate-300">
                        Open the studio, drop in your first places, and export your first map video today.
                    </p>
                    <Link
                        href="/studio"
                        className="mt-8 inline-flex items-center gap-2 rounded-full bg-teal-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700"
                    >
                        Start creating free
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                    <p className="mt-4 text-sm text-slate-400">Free plan · No sign-up to try</p>
                </div>

                <div className="grid gap-10 border-b border-white/10 py-14 md:grid-cols-3">
                    <div>
                        <Link href="/" className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white">
                                <Clapperboard className="h-5 w-5" />
                            </span>
                            <span className="font-display text-xl font-extrabold tracking-tight">
                                Map<span className="text-teal-400">Cine</span>
                            </span>
                        </Link>
                        <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
                            Cinematic map animation in the browser. No After Effects, no Blender, just your story on a
                            map.
                        </p>
                    </div>
                    <div>
                        <h3 className="text-sm font-bold tracking-widest text-slate-300 uppercase">Product</h3>
                        <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                            {footerProductLinks.map((link) => (
                                <li key={link.href}>
                                    {link.href === '/blog' ? (
                                        <Link href="/blog" className="text-slate-400 transition-colors hover:text-white">
                                            {link.label}
                                        </Link>
                                    ) : (
                                        <a href={link.href} className="text-slate-400 transition-colors hover:text-white">
                                            {link.label}
                                        </a>
                                    )}
                                </li>
                            ))}
                            <li>
                                <Link href="/studio" className="text-slate-400 transition-colors hover:text-white">
                                    Studio
                                </Link>
                            </li>
                        </ul>
                    </div>
                    <div>
                        <h3 className="text-sm font-bold tracking-widest text-slate-300 uppercase">Account</h3>
                        <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                            <li>
                                <Link href={login()} className="text-slate-400 transition-colors hover:text-white">
                                    Log in
                                </Link>
                            </li>
                            <li>
                                <Link href={register()} className="text-slate-400 transition-colors hover:text-white">
                                    Register
                                </Link>
                            </li>
                            <li>
                                <Link href={dashboard()} className="text-slate-400 transition-colors hover:text-white">
                                    Dashboard
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>

                <div aria-hidden="true" className="overflow-hidden py-6 select-none">
                    <p className="text-center text-[19vw] leading-[0.85] font-black tracking-tight text-teal-400/15 md:text-[11rem]">
                        MAPCINE
                    </p>
                </div>

                <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 py-6 text-sm text-slate-400 sm:flex-row">
                    <p>© 2026 MapCine. All rights reserved.</p>
                    <p>Cinematic map animation, made in the browser.</p>
                </div>
            </div>
        </footer>
    );
}
