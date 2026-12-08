import { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Clapperboard, Menu, Moon, Sun, X } from 'lucide-react';
import { dashboard, login, register } from '@/routes';
import { navLinks } from '@/data/homepage';
import { useAppearance } from '@/hooks/use-appearance';

export default function Header() {
    const { auth } = usePage().props;
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const [scrolled, setScrolled] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    // The hero is dark teal-green in both themes, so the header sits light-on-dark
    // until the user scrolls, then it switches to solid theme-aware styling.
    const onDark = !scrolled;
    const navLinkClass = onDark
        ? 'text-white/80 hover:text-white'
        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white';
    const iconButtonClass = onDark
        ? 'text-white hover:bg-white/10'
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10';

    return (
        <header
            className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
                scrolled
                    ? 'border-b border-slate-200 bg-white/90 shadow-sm backdrop-blur dark:border-white/10 dark:bg-[#0D1512]/95'
                    : 'bg-transparent'
            }`}
        >
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                <Link href="/" className="flex items-center gap-2.5" aria-label="MapCine home">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-lg shadow-teal-500/30">
                        <Clapperboard className="h-5 w-5" />
                    </span>
                    <span
                        className={`font-display text-xl font-extrabold tracking-tight ${
                            onDark ? 'text-white' : 'text-slate-900 dark:text-white'
                        }`}
                    >
                        Map<span className="text-teal-500">Cine</span>
                    </span>
                </Link>

                <nav className="hidden items-center gap-8 lg:flex" aria-label="Main navigation">
                    {navLinks.map((link) =>
                        link.href === '/blog' ? (
                            <Link
                                key={link.href}
                                href="/blog"
                                className={`text-sm font-medium transition-colors ${navLinkClass}`}
                            >
                                {link.label}
                            </Link>
                        ) : (
                            <a
                                key={link.href}
                                href={link.href}
                                className={`text-sm font-medium transition-colors ${navLinkClass}`}
                            >
                                {link.label}
                            </a>
                        ),
                    )}
                </nav>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark')}
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${iconButtonClass}`}
                        aria-label={resolvedAppearance === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    >
                        {resolvedAppearance === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                    </button>
                    {auth.user ? (
                        <Link
                            href={dashboard()}
                            className="hidden rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700 sm:inline-block"
                        >
                            Dashboard
                        </Link>
                    ) : (
                        <>
                            <Link
                                href={login()}
                                className={`hidden rounded-full px-4 py-2 text-sm font-medium transition-colors sm:inline-block ${navLinkClass}`}
                            >
                                Log in
                            </Link>
                            <Link
                                href="/studio"
                                className="hidden rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700 sm:inline-block"
                            >
                                Start creating
                            </Link>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => setMenuOpen((open) => !open)}
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors lg:hidden ${iconButtonClass}`}
                        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={menuOpen}
                    >
                        {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>
            </div>

            {menuOpen ? (
                <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden dark:border-white/10 dark:bg-[#0D1512]">
                    <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
                        {navLinks.map((link) =>
                            link.href === '/blog' ? (
                                <Link
                                    key={link.href}
                                    href="/blog"
                                    onClick={() => setMenuOpen(false)}
                                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                                >
                                    {link.label}
                                </Link>
                            ) : (
                                <a
                                    key={link.href}
                                    href={link.href}
                                    onClick={() => setMenuOpen(false)}
                                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                                >
                                    {link.label}
                                </a>
                            ),
                        )}
                        {auth.user ? (
                            <Link
                                href={dashboard()}
                                className="mt-2 rounded-full bg-teal-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
                            >
                                Dashboard
                            </Link>
                        ) : (
                            <>
                                <Link
                                    href={login()}
                                    className="mt-2 rounded-full border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-700 dark:border-white/20 dark:text-slate-200"
                                >
                                    Log in
                                </Link>
                                <Link
                                    href={register()}
                                    className="mt-2 rounded-full border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-700 dark:border-white/20 dark:text-slate-200"
                                >
                                    Register
                                </Link>
                                <Link
                                    href="/studio"
                                    className="mt-2 rounded-full bg-teal-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
                                >
                                    Start creating
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            ) : null}
        </header>
    );
}
