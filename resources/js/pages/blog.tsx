import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import Header from '@/components/mapcine/Header';
import Footer from '@/components/mapcine/Footer';
import BlogHero from '@/components/mapcine/blog/BlogHero';
import BlogCard from '@/components/mapcine/blog/BlogCard';
import { blogCategories, blogPosts } from '@/data/blog';

export default function Blog() {
    const [category, setCategory] = useState<string>('All');
    const featured = blogPosts.find((post) => post.featured) ?? blogPosts[0];
    const filtered = category === 'All' ? blogPosts : blogPosts.filter((post) => post.category === category);
    const rest = blogPosts.filter((post) => post.slug !== featured.slug);

    return (
        <div className="mapcine min-h-screen overflow-x-hidden bg-white font-sans text-slate-900 dark:bg-[#0D1512] dark:text-white">
            <Head title="Blog — MapCine" />
            <Header />
            <main>
                <BlogHero
                    eyebrow="Blog"
                    title="Stories, guides, and map craft"
                    description="How to make better map animations: camera moves, trade flows, Khmer labels, and what we are building next."
                />

                <section className="py-12 sm:py-16">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="mb-8 flex flex-wrap gap-2" aria-label="Filter by category">
                            {blogCategories.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => setCategory(item)}
                                    aria-pressed={category === item}
                                    className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                                        category === item
                                            ? 'bg-teal-600 text-white shadow-lg shadow-teal-500/30'
                                            : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-500 hover:text-teal-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-teal-400'
                                    }`}
                                >
                                    {item}
                                </button>
                            ))}
                        </div>

                        {category === 'All' ? (
                            <article className="mb-10 grid gap-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-2 dark:border-white/10 dark:bg-white/5">
                                <div className="relative flex min-h-56 items-center justify-center bg-[#0D1512]">
                                    <div
                                        className="pointer-events-none absolute inset-0"
                                        aria-hidden="true"
                                        style={{
                                            background:
                                                'radial-gradient(300px 150px at 80% 10%, rgba(20,184,166,0.25), transparent 60%)',
                                        }}
                                    />
                                    <span className="relative rounded-full bg-teal-600 px-3 py-1.5 text-xs font-bold text-white">
                                        Featured · {featured.category}
                                    </span>
                                </div>
                                <div className="flex min-w-0 flex-col justify-center p-6 sm:p-8">
                                    <p className="text-xs font-semibold tracking-wide text-teal-600 uppercase dark:text-teal-400">
                                        {featured.date} · {featured.readTime} · {featured.author}
                                    </p>
                                    <h2 className="font-display mt-3 text-2xl leading-snug font-bold break-words sm:text-3xl">
                                        <Link
                                            href={`/blog/${featured.slug}`}
                                            className="transition-colors hover:text-teal-600 dark:hover:text-teal-400"
                                        >
                                            {featured.title}
                                        </Link>
                                    </h2>
                                    <p className="mt-3 leading-relaxed text-slate-600 break-words dark:text-slate-300">
                                        {featured.excerpt}
                                    </p>
                                    <Link
                                        href={`/blog/${featured.slug}`}
                                        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-teal-600 transition-colors hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                                    >
                                        Read article
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                </div>
                            </article>
                        ) : null}

                        {filtered.length === 0 ? (
                            <p className="py-12 text-center text-slate-600 dark:text-slate-300">
                                No articles in this category yet.
                            </p>
                        ) : (
                            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {(category === 'All' ? rest : filtered).map((post) => (
                                    <BlogCard key={post.slug} post={post} />
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
