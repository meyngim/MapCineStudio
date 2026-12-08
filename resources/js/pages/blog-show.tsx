import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, CalendarDays, Clock, Tag, User } from 'lucide-react';
import Header from '@/components/mapcine/Header';
import Footer from '@/components/mapcine/Footer';
import BlogHero from '@/components/mapcine/blog/BlogHero';
import BlogCard from '@/components/mapcine/blog/BlogCard';
import SectionHeading from '@/components/mapcine/SectionHeading';
import { getBlogPost, getRelatedPosts } from '@/data/blog';

type BlogShowProps = {
    slug: string;
};

export default function BlogShow({ slug }: BlogShowProps) {
    const post = getBlogPost(slug);
    const related = getRelatedPosts(slug, 3);

    if (!post) {
        return (
            <div className="mapcine min-h-screen overflow-x-hidden bg-white font-sans text-slate-900 dark:bg-[#0D1512] dark:text-white">
                <Head title="Article not found — MapCine" />
                <Header />
                <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 pt-28 pb-16 text-center">
                    <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Article not found</h1>
                    <p className="mt-4 max-w-md leading-relaxed text-slate-600 dark:text-slate-300">
                        This article does not exist, or it may have moved. Have a look at the rest of the blog instead.
                    </p>
                    <Link
                        href="/blog"
                        className="mt-8 inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 transition-colors hover:bg-teal-700"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to blog
                    </Link>
                </main>
                <Footer />
            </div>
        );
    }

    return (
        <div className="mapcine min-h-screen overflow-x-hidden bg-white font-sans text-slate-900 dark:bg-[#0D1512] dark:text-white">
            <Head title={`${post.title} — MapCine Blog`} />
            <Header />
            <main>
                <BlogHero
                    eyebrow={`Blog · ${post.category}`}
                    title={post.title}
                    description={post.excerpt}
                    meta={
                        <>
                            <span className="inline-flex items-center gap-1.5">
                                <User className="h-4 w-4 text-teal-400" />
                                {post.author}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarDays className="h-4 w-4 text-teal-400" />
                                {post.date}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Clock className="h-4 w-4 text-teal-400" />
                                {post.readTime}
                            </span>
                        </>
                    }
                />

                <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
                    <Link
                        href="/blog"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-teal-600 transition-colors hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to blog
                    </Link>
                    <div className="mt-8 flex min-w-0 flex-col gap-5 text-lg leading-relaxed break-words text-slate-700 dark:text-slate-200">
                        {post.content.map((paragraph) => (
                            <p key={paragraph.slice(0, 32)}>{paragraph}</p>
                        ))}
                    </div>
                    <div className="mt-10 flex flex-wrap gap-2 border-t border-slate-200 pt-8 dark:border-white/10">
                        {post.tags.map((tag) => (
                            <span
                                key={tag}
                                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300"
                            >
                                <Tag className="h-3 w-3" />
                                {tag}
                            </span>
                        ))}
                    </div>
                </article>

                <section className="bg-slate-50 py-16 sm:py-20 dark:bg-[#12211C]">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <SectionHeading eyebrow="Keep reading" title="Related articles" />
                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {related.map((relatedPost) => (
                                <BlogCard key={relatedPost.slug} post={relatedPost} />
                            ))}
                        </div>
                        <p className="mt-10 text-center">
                            <Link
                                href="/blog"
                                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-600 transition-colors hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                            >
                                View all articles
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </p>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
