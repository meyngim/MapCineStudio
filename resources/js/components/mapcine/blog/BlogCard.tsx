import { Link } from '@inertiajs/react';
import { ArrowRight, Camera, Clapperboard, Languages, Newspaper, Sparkles, TrendingUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BlogPost } from '@/data/blog';

const categoryIcons: Record<string, LucideIcon> = {
    News: Newspaper,
    Camera: Camera,
    Trade: TrendingUp,
    Storytelling: Clapperboard,
    'Map style': Languages,
    Product: Sparkles,
};

export default function BlogCard({ post }: { post: BlogPost }) {
    const Icon = categoryIcons[post.category] ?? Newspaper;

    return (
        <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-lg dark:border-white/10 dark:bg-white/5">
            <Link href={`/blog/${post.slug}`} className="block" aria-label={post.title}>
                <div className="relative flex aspect-[8/5] w-full items-center justify-center overflow-hidden bg-[#0D1512]">
                    <div
                        className="pointer-events-none absolute inset-0"
                        aria-hidden="true"
                        style={{
                            background:
                                'radial-gradient(300px 150px at 80% 10%, rgba(20,184,166,0.25), transparent 60%), radial-gradient(250px 150px at 10% 90%, rgba(34,211,238,0.12), transparent 60%)',
                        }}
                    />
                    <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-500/30">
                        <Icon className="h-7 w-7" />
                    </span>
                    <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
                        {post.category}
                    </span>
                    {post.featured ? (
                        <span className="absolute top-3 right-3 rounded-full bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white">
                            Featured
                        </span>
                    ) : null}
                </div>
            </Link>
            <div className="flex min-w-0 flex-1 flex-col p-6">
                <p className="text-xs font-semibold tracking-wide text-teal-600 uppercase dark:text-teal-400">
                    {post.date} · {post.readTime}
                </p>
                <h3 className="font-display mt-2 text-lg leading-snug font-bold text-slate-900 break-words dark:text-white">
                    <Link href={`/blog/${post.slug}`} className="transition-colors hover:text-teal-600 dark:hover:text-teal-400">
                        {post.title}
                    </Link>
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600 break-words dark:text-slate-300">
                    {post.excerpt}
                </p>
                <Link
                    href={`/blog/${post.slug}`}
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-teal-600 transition-colors hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                >
                    Read article
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
            </div>
        </article>
    );
}
